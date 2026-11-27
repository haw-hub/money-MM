-- Phase 3 only. Apply after the two Phase 2 migrations; do not rerun setup SQL.
begin;
alter table public.wallets add column version integer not null default 1;

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  wallet_id uuid not null,
  destination_wallet_id uuid,
  category_id uuid,
  refund_of uuid,
  kind text not null check(kind in ('income','expense','transfer','refund','adjustment')),
  amount bigint not null check(amount between -1000000000000 and 1000000000000 and amount <> 0),
  currency text not null default 'MMK' check(currency='MMK'),
  description text not null check(char_length(btrim(description)) between 1 and 140),
  notes text not null default '' check(char_length(notes)<=1000),
  occurred_on date not null,
  source text not null default 'manual' check(source='manual'),
  version integer not null default 1,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,id),
  foreign key(user_id,wallet_id) references public.wallets(user_id,id),
  foreign key(user_id,destination_wallet_id) references public.wallets(user_id,id),
  foreign key(user_id,category_id) references public.categories(user_id,id),
  foreign key(user_id,refund_of) references public.transactions(user_id,id),
  check(kind='adjustment' or amount>0),
  check((kind='transfer')=(destination_wallet_id is not null)),
  check(wallet_id is distinct from destination_wallet_id),
  check((kind='refund')=(refund_of is not null)),
  check((kind in ('income','expense','refund'))=(category_id is not null))
);
create index transactions_owner_date_idx on public.transactions(user_id,occurred_on desc,id) where deleted_at is null;
create index transactions_wallet_idx on public.transactions(user_id,wallet_id);
create index transactions_destination_idx on public.transactions(user_id,destination_wallet_id);
create index transactions_refund_idx on public.transactions(user_id,refund_of);
create trigger touch_updated before update on public.transactions for each row execute function public.touch_updated_at();

-- Persistent idempotency receipts survive edits and soft-deletions.
create table public.finance_requests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_key uuid not null,
  operation text not null,
  payload jsonb not null,
  entity_id uuid not null,
  created_at timestamptz not null default now(),
  primary key(user_id,request_key)
);
alter table public.transactions enable row level security;
alter table public.transactions force row level security;
alter table public.finance_requests enable row level security;
alter table public.finance_requests force row level security;
create policy owner_select on public.transactions for select to authenticated using((select auth.uid())=user_id);
create policy owner_receipts on public.finance_requests for select to authenticated using((select auth.uid())=user_id);
revoke all on public.transactions,public.finance_requests from public,anon,authenticated;
grant select on public.transactions to authenticated;

-- A transfer is ONE atomic ledger row containing both ends. This read-only
-- invoker view exposes transfers without duplicated money or partial legs.
create view public.transfers with (security_invoker=true) as
  select id,user_id,wallet_id as source_wallet_id,destination_wallet_id,amount,currency,occurred_on,version
  from public.transactions where kind='transfer' and deleted_at is null;
revoke all on public.transfers from public,anon,authenticated;
grant select on public.transfers to authenticated;

create function public.finance_mutate(operation text,payload jsonb,request_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid(); entity uuid; existing public.finance_requests%rowtype;
  old_tx public.transactions%rowtype; original public.transactions%rowtype;
  old_wallet public.wallets%rowtype; amount_value bigint; kind_value text;
  wallet uuid; destination uuid; category uuid; refund uuid; day_value date; zone text;
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode='28000'; end if;
  if request_key is null or jsonb_typeof(payload) is distinct from 'object' or payload ? 'user_id' then raise exception 'INVALID_INPUT'; end if;
  -- Serialize a user's financial writes, including refunds and retries. Readers
  -- continue using MVCC; no independently editable balance is stored.
  perform 1 from public.profiles where id=uid for update;
  if not found then raise exception 'UNAUTHORIZED'; end if;
  select * into existing from public.finance_requests r where r.user_id=uid and r.request_key=finance_mutate.request_key;
  if found then
    if existing.operation<>operation or existing.payload<>payload then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return existing.entity_id;
  end if;
  entity := nullif(payload->>'id','')::uuid;
  select timezone into zone from public.user_settings where user_id=uid;

  if operation like 'wallet.%' then
    if operation<>'wallet.create' then
      select * into old_wallet from public.wallets where id=entity and user_id=uid for update;
      if not found then raise exception 'NOT_FOUND'; end if;
      if old_wallet.version is distinct from (payload->>'version')::integer then raise exception 'STALE_VERSION'; end if;
    end if;
    if operation='wallet.create' then
      if entity is not null then raise exception 'INVALID_INPUT'; end if;
      if coalesce(payload->>'opening_balance','') !~ '^[0-9]+$' then raise exception 'INVALID_AMOUNT'; end if;
      insert into public.wallets(user_id,name,type,opening_balance,include_in_total,color)
      values(uid,btrim(payload->>'name'),payload->>'type',(payload->>'opening_balance')::bigint,(payload->>'include_in_total')::boolean,payload->>'color') returning id into entity;
    elsif operation='wallet.update' then
      if (payload->>'opening_balance')::bigint<>old_wallet.opening_balance then raise exception 'OPENING_BALANCE_IMMUTABLE'; end if;
      update public.wallets set name=btrim(payload->>'name'),type=payload->>'type',include_in_total=(payload->>'include_in_total')::boolean,color=payload->>'color',version=version+1 where id=entity and user_id=uid;
    elsif operation='wallet.archive' then
      update public.wallets set archived=(payload->>'archived')::boolean,version=version+1 where id=entity and user_id=uid;
    elsif operation='wallet.delete' then
      if exists(select 1 from public.transactions where user_id=uid and (wallet_id=entity or destination_wallet_id=entity)) then raise exception 'WALLET_HAS_HISTORY'; end if;
      delete from public.wallets where id=entity and user_id=uid;
    else raise exception 'INVALID_OPERATION'; end if;

  elsif operation in ('entry.save','entry.delete') then
    if entity is not null then
      select * into old_tx from public.transactions where id=entity and user_id=uid and deleted_at is null for update;
      if not found then raise exception 'NOT_FOUND'; end if;
      if old_tx.version is distinct from (payload->>'version')::integer then raise exception 'STALE_VERSION'; end if;
      if exists(select 1 from public.transactions where user_id=uid and refund_of=entity and deleted_at is null) then raise exception 'EXPENSE_HAS_REFUNDS'; end if;
    end if;
    if operation='entry.delete' then
      if entity is null then raise exception 'NOT_FOUND'; end if;
      update public.transactions set deleted_at=now(),version=version+1 where id=entity and user_id=uid;
    else
      kind_value:=payload->>'kind'; wallet:=(payload->>'wallet_id')::uuid;
      destination:=(payload->>'destination_wallet_id')::uuid; category:=(payload->>'category_id')::uuid;
      refund:=(payload->>'refund_of')::uuid;
      if coalesce(payload->>'amount','') !~ '^-?[0-9]+$' then raise exception 'INVALID_AMOUNT'; end if;
      amount_value:=(payload->>'amount')::bigint; day_value:=(payload->>'occurred_on')::date;
      if day_value>(now() at time zone zone)::date or day_value<date '1900-01-01' then raise exception 'INVALID_DATE'; end if;
      if old_tx.id is not null and old_tx.kind<>kind_value then raise exception 'TYPE_IMMUTABLE'; end if;
      if not exists(select 1 from public.wallets where user_id=uid and id=wallet and not archived) then raise exception 'INVALID_WALLET'; end if;
      if destination is not null and not exists(select 1 from public.wallets where user_id=uid and id=destination and not archived) then raise exception 'INVALID_WALLET'; end if;
      if category is not null and not exists(select 1 from public.categories where user_id=uid and id=category and type=case when kind_value='income' then 'income' else 'expense' end) then raise exception 'INVALID_CATEGORY'; end if;
      if kind_value='refund' then
        select * into original from public.transactions where user_id=uid and id=refund and kind='expense' and deleted_at is null;
        if not found or original.category_id<>category or day_value<original.occurred_on then raise exception 'INVALID_REFUND'; end if;
        if amount_value+coalesce((select sum(amount) from public.transactions where user_id=uid and refund_of=refund and deleted_at is null and id is distinct from entity),0)>original.amount then raise exception 'REFUND_EXCEEDS_EXPENSE'; end if;
      end if;
      if entity is null then
        insert into public.transactions(user_id,wallet_id,destination_wallet_id,category_id,refund_of,kind,amount,description,notes,occurred_on)
        values(uid,wallet,destination,category,refund,kind_value,amount_value,btrim(payload->>'description'),payload->>'notes',day_value) returning id into entity;
      else
        update public.transactions set wallet_id=wallet,destination_wallet_id=destination,category_id=category,refund_of=refund,amount=amount_value,description=btrim(payload->>'description'),notes=payload->>'notes',occurred_on=day_value,version=version+1 where id=entity and user_id=uid;
      end if;
    end if;
  else raise exception 'INVALID_OPERATION'; end if;
  insert into public.finance_requests(user_id,request_key,operation,payload,entity_id) values(uid,request_key,operation,payload,entity);
  return entity;
end;
$$;

-- One SQL statement returns a consistent authenticated snapshot. All amounts
-- are strings to preserve exactness during JSON transport and summation.
create function public.finance_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
  'wallets',coalesce((select jsonb_agg(to_jsonb(w)||jsonb_build_object('opening_balance',w.opening_balance::text) order by w.created_at,w.id) from public.wallets w where w.user_id=auth.uid()),'[]'::jsonb),
  'transactions',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('amount',t.amount::text) order by t.occurred_on desc,t.created_at desc,t.id) from public.transactions t where t.user_id=auth.uid() and t.deleted_at is null),'[]'::jsonb),
  'categories',coalesce((select jsonb_agg(to_jsonb(c) order by c.name) from public.categories c where c.user_id=auth.uid()),'[]'::jsonb)
);
$$;
revoke all on function public.finance_mutate(text,jsonb,uuid), public.finance_snapshot() from public,anon,authenticated;
grant execute on function public.finance_mutate(text,jsonb,uuid), public.finance_snapshot() to authenticated;
commit;
