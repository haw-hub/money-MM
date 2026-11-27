-- Money MM Phase 2 setup for a fresh project.
-- Apply once in the Supabase SQL Editor. Do not rerun on an already-migrated schema.

-- Source: supabase/migrations/202611260001_foundation.sql
-- Phase 2 foundation. Apply once through the Supabase SQL editor or CLI.
begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  language text not null default 'my' check (language in ('en','my')),
  currency text not null default 'MMK' check (currency = 'MMK'),
  timezone text not null default 'Asia/Yangon' check (char_length(timezone) between 1 and 64),
  monthly_income_estimate bigint not null default 0 check (monthly_income_estimate between 0 and 1000000000000),
  salary_day smallint check (salary_day between 1 and 31),
  budget_method text not null default 'custom' check (budget_method in ('50_30_20','zero_based','custom')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  type text not null check (type in ('cash','mobile','bank','savings','other')),
  currency text not null default 'MMK' check (currency = 'MMK'),
  opening_balance bigint not null default 0 check (opening_balance between 0 and 1000000000000),
  icon text not null default 'wallet',
  color text not null default '#7567F8',
  include_in_total boolean not null default true,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, id),
  unique(user_id, name)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  type text not null check (type in ('income','expense')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, id),
  unique(user_id, name, type)
);
create index wallets_owner_idx on public.wallets(user_id, archived);
create index categories_owner_idx on public.categories(user_id, type);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
create function public.validate_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists(select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Invalid timezone' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger settings_timezone before insert or update on public.user_settings for each row execute function public.validate_timezone();

do $$ declare tab text; col text; begin
  foreach tab in array array['profiles','user_settings','wallets','categories'] loop
    execute format('alter table public.%I enable row level security', tab);
    execute format('alter table public.%I force row level security', tab);
    col := case when tab = 'profiles' then 'id' else 'user_id' end;
    execute format('create policy owner_select on public.%I for select to authenticated using ((select auth.uid()) = %I)',tab,col);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = %I)',tab,col);
    execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)',tab,col,col);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = %I)',tab,col);
    execute format('create trigger touch_updated before update on public.%I for each row execute function public.touch_updated_at()',tab);
  end loop;
end $$;

-- Explicit grants, rather than relying on Supabase's default table privileges.
revoke all on public.profiles, public.user_settings, public.wallets, public.categories from anon, authenticated;
grant select on public.profiles, public.user_settings, public.wallets, public.categories to authenticated;
grant update(display_name) on public.profiles to authenticated;
grant update(language,currency,timezone,monthly_income_estimate,salary_day,budget_method) on public.user_settings to authenticated;
-- Wallet opening balances are created only by onboarding, never editable balance caches.
grant insert(name,type,user_id,is_default), update(name,type), delete on public.categories to authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id) values(new.id);
  insert into public.user_settings(user_id) values(new.id);
  insert into public.categories(user_id,name,type,is_default)
  select new.id, name, 'expense', true from unnest(array['Food & Drinks','Transportation','Groceries','Housing','Utilities','Shopping','Family','Healthcare','Education','Entertainment','Internet & Mobile','Subscriptions','Travel','Gifts & Donations','Other']) as name;
  insert into public.categories(user_id,name,type,is_default)
  select new.id, name, 'income', true from unnest(array['Salary','Freelance','Business','Bonus','Gift','Other Income']) as name;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Retry-safe and atomic: profile/settings/wallets commit together, or all roll back.
create function public.complete_onboarding(payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); wallet jsonb; begin
  if uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  perform 1 from public.profiles where id = uid for update;
  if not found then raise exception 'Profile missing'; end if;
  if exists(select 1 from public.profiles where id=uid and onboarding_completed_at is not null) then return; end if;
  if jsonb_typeof(payload) is distinct from 'object'
    or jsonb_typeof(payload->'wallets') is distinct from 'array' then raise exception 'Invalid onboarding'; end if;
  if jsonb_array_length(payload->'wallets') > 10
    or char_length(btrim(coalesce(payload->>'display_name',''))) not between 1 and 60 then raise exception 'Invalid onboarding'; end if;
  update public.user_settings set
    language = payload->>'language', currency = payload->>'currency', timezone = payload->>'timezone',
    monthly_income_estimate = (payload->>'monthly_income_estimate')::bigint,
    salary_day = (payload->>'salary_day')::smallint, budget_method = payload->>'budget_method'
  where user_id = uid;
  for wallet in select * from jsonb_array_elements(payload->'wallets') loop
    -- Reject fractional or out-of-range money before integer conversion.
    if (wallet->>'opening_balance')::numeric <> trunc((wallet->>'opening_balance')::numeric) then raise exception 'Whole MMK required'; end if;
    insert into public.wallets(user_id,name,type,opening_balance)
    values(uid,btrim(wallet->>'name'),wallet->>'type',(wallet->>'opening_balance')::bigint);
  end loop;
  if (payload->>'monthly_income_estimate')::numeric <> trunc((payload->>'monthly_income_estimate')::numeric) then raise exception 'Whole MMK required'; end if;
  update public.profiles set display_name = btrim(payload->>'display_name'), onboarding_completed_at = now() where id = uid;
end;
$$;

-- A narrowly scoped self-service deletion; no user id parameter or service key.
create function public.delete_own_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.handle_new_user(), public.touch_updated_at(), public.validate_timezone(), public.complete_onboarding(jsonb), public.delete_own_account() from public, anon, authenticated;
grant execute on function public.complete_onboarding(jsonb), public.delete_own_account() to authenticated;

commit;


-- Source: supabase/migrations/202611260002_profile.sql
begin;
create function public.update_own_profile(payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); begin
  if uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if char_length(btrim(coalesce(payload->>'display_name',''))) not between 1 and 60
    or (payload->>'monthly_income_estimate')::numeric <> trunc((payload->>'monthly_income_estimate')::numeric)
    then raise exception 'Invalid profile'; end if;
  update public.profiles set display_name=btrim(payload->>'display_name') where id=uid;
  update public.user_settings set language=payload->>'language',currency=payload->>'currency',timezone=payload->>'timezone',
    monthly_income_estimate=(payload->>'monthly_income_estimate')::bigint,salary_day=(payload->>'salary_day')::smallint,
    budget_method=payload->>'budget_method' where user_id=uid;
end;
$$;
revoke all on function public.update_own_profile(jsonb) from public,anon,authenticated;
grant execute on function public.update_own_profile(jsonb) to authenticated;
commit;


-- Verify all four tables have row-level security enabled.
select tablename, rowsecurity from pg_tables where schemaname='public' and tablename in ('profiles','user_settings','wallets','categories');
