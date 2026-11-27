-- Phase 4: normalized plans share one funding pot, never a second balance.
begin;
alter table public.user_settings add column spending_until date check(spending_until>=date '1900-01-01');
alter table public.transactions drop constraint transactions_source_check;
alter table public.transactions add constraint transactions_source_check check(source in ('manual','recurring'));
create table public.planning_funds(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 wallet_id uuid not null, amount bigint not null check(amount between 0 and 1000000000000), version integer not null default 1,
 unique(user_id,id), foreign key(user_id,wallet_id) references public.wallets(user_id,id)
);
create table public.planning_items(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 kind text not null check(kind in ('budget','reservation','goal','bill','rule')),
 name text not null check(char_length(btrim(name)) between 1 and 140), amount bigint not null check(amount between 1 and 1000000000000),
 category_id uuid, wallet_id uuid, funding_id uuid, due_on date not null check(due_on>=date '1900-01-01'),
 frequency text not null default 'monthly' check(frequency in ('daily','weekly','monthly','yearly','custom')),
 interval_days integer not null default 1 check(interval_days between 1 and 3660),
 notes text not null default '' check(char_length(notes)<=1000),
 priority text not null default 'normal' check(priority in ('low','normal','high')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 entry_kind text not null default 'expense' check(entry_kind in ('income','expense')),
 next_on date not null, active boolean not null default true, version integer not null default 1,
 unique(user_id,id), foreign key(user_id,category_id) references public.categories(user_id,id),
 foreign key(user_id,wallet_id) references public.wallets(user_id,id), foreign key(user_id,funding_id) references public.planning_funds(user_id,id),
 check(kind not in ('bill','rule') or (wallet_id is not null and category_id is not null)),
 check(kind<>'budget' or extract(day from due_on)=1), check(kind in ('reservation','goal','bill') or funding_id is null)
);
create trigger planning_touch before update on public.planning_items for each row execute function public.touch_updated_at();
create unique index budget_period_category on public.planning_items(user_id,due_on,coalesce(category_id,'00000000-0000-0000-0000-000000000000'::uuid)) where kind='budget' and active;
create table public.planning_occurrences(
 user_id uuid not null references public.profiles(id) on delete cascade, item_id uuid not null, occurred_on date not null,
 transaction_id uuid not null, primary key(user_id,item_id,occurred_on),
 foreign key(user_id,item_id) references public.planning_items(user_id,id), foreign key(user_id,transaction_id) references public.transactions(user_id,id)
);
create unique index one_bill_payment on public.planning_occurrences(user_id,item_id) where occurred_on=date '0001-01-01';
create table public.notification_reads(
 user_id uuid not null references public.profiles(id) on delete cascade, key text not null check(char_length(key) between 1 and 180),
 primary key(user_id,key)
);
-- Allocation audit, not a cash ledger. Signed differences never count as income.
create table public.goal_contributions(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,
 funding_id uuid not null,amount bigint not null,request_key uuid not null,created_at timestamptz not null default now(),
 unique(user_id,request_key),foreign key(user_id,funding_id) references public.planning_funds(user_id,id)
);
do $$declare tab text;begin
 foreach tab in array array['planning_funds','planning_items','planning_occurrences','notification_reads','goal_contributions'] loop
 execute format('alter table public.%I enable row level security',tab);
 execute format('alter table public.%I force row level security',tab);
 execute format('create policy owner_select on public.%I for select to authenticated using((select auth.uid())=user_id)',tab);
 execute format('revoke all on public.%I from public,anon,authenticated',tab);
 execute format('grant select on public.%I to authenticated',tab);
 end loop;
end$$;

create function public.planning_mutate(operation text,payload jsonb,request_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); entity uuid; old public.planning_items%rowtype; fund public.planning_funds%rowtype;
 receipt public.finance_requests%rowtype; tx uuid; day date; today date; zone text; n integer:=0; category_type text; part jsonb; child uuid;
begin
 if uid is null then raise exception 'UNAUTHORIZED'; end if;
 if request_key is null or jsonb_typeof(payload) is distinct from 'object' or payload ? 'user_id' then raise exception 'INVALID_INPUT'; end if;
 perform 1 from public.profiles where id=uid for update;
 if not found then raise exception 'UNAUTHORIZED'; end if;
 select * into receipt from public.finance_requests r where r.user_id=uid and r.request_key=planning_mutate.request_key;
 if found then
 if receipt.operation<>operation or receipt.payload<>payload then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
 return receipt.entity_id; end if;
 entity:=nullif(payload->>'id','')::uuid;
 select timezone into zone from public.user_settings where user_id=uid;
 today:=(now() at time zone zone)::date;
 if operation='period.save' then
 if (select spending_until from public.user_settings where user_id=uid) is distinct from (payload->>'expected_until')::date then raise exception 'STALE_VERSION'; end if;
 if (payload->>'until')::date<today then raise exception 'INVALID_DATE'; end if;
 update public.user_settings set spending_until=(payload->>'until')::date where user_id=uid; entity:=gen_random_uuid();
 elsif operation='budget.template' then
 if jsonb_array_length(payload->'items') not between 1 and 30 then raise exception 'INVALID_INPUT'; end if;
 if (select sum((value->>'percent')::integer) from jsonb_array_elements(payload->'items'))>100 then raise exception 'INVALID_PERCENT'; end if;
 for part in select value from jsonb_array_elements(payload->'items') loop
 if (part->>'percent')::integer not between 1 and 100 then raise exception 'INVALID_PERCENT'; end if;
 child:=public.planning_mutate('plan.save',jsonb_build_object('kind','budget','name',part->>'name','amount',(((payload->>'total')::bigint*(part->>'percent')::integer)/100)::text,'wallet_id',null,'category_id',part->>'category_id','funding_id',null,'due_on',payload->>'due_on','frequency','monthly','entry_kind','expense','active',true),gen_random_uuid());
 end loop;
 entity:=child;
 elsif operation='notification.read' then
 insert into public.notification_reads values(uid,payload->>'key') on conflict do nothing;
 entity:=gen_random_uuid();
 elsif operation='fund.save' then
 if coalesce(payload->>'amount','') !~ '^[0-9]+$' then raise exception 'INVALID_AMOUNT'; end if;
 if not exists(select 1 from public.wallets where user_id=uid and id=(payload->>'wallet_id')::uuid and not archived) then raise exception 'INVALID_WALLET'; end if;
 if entity is null then
 insert into public.planning_funds(user_id,wallet_id,amount) values(uid,(payload->>'wallet_id')::uuid,(payload->>'amount')::bigint) returning id into entity;
 else
 select * into fund from public.planning_funds where user_id=uid and id=entity;
 if not found then raise exception 'NOT_FOUND'; end if;
 if fund.version is distinct from (payload->>'version')::integer then raise exception 'STALE_VERSION'; end if;
 -- Keep the funding wallet stable: reallocation must be explicit, not a transfer.
 if fund.wallet_id<>(payload->>'wallet_id')::uuid then raise exception 'FUND_WALLET_IMMUTABLE'; end if;
 update public.planning_funds set amount=(payload->>'amount')::bigint,version=version+1 where id=entity and user_id=uid;
 end if;
 insert into public.goal_contributions(user_id,funding_id,amount,request_key) values(uid,entity,(payload->>'amount')::bigint-coalesce(fund.amount,0),request_key);
 else
 if entity is not null then
 select * into old from public.planning_items where user_id=uid and id=entity;
 if not found then raise exception 'NOT_FOUND'; end if;
 if old.version is distinct from (payload->>'version')::integer then raise exception 'STALE_VERSION'; end if;
 end if;
 if operation='plan.save' then
 if coalesce(payload->>'amount','') !~ '^[0-9]+$' then raise exception 'INVALID_AMOUNT'; end if;
 if old.id is not null and old.kind<>payload->>'kind' then raise exception 'TYPE_IMMUTABLE'; end if;
 if old.kind='rule' and (old.due_on<>(payload->>'due_on')::date or old.frequency<>payload->>'frequency' or old.interval_days<>coalesce((payload->>'interval_days')::integer,1)) then raise exception 'SCHEDULE_IMMUTABLE'; end if;
 if old.kind in ('bill','reservation') and exists(select 1 from public.planning_occurrences where user_id=uid and item_id=entity) then raise exception 'PAID_BILL_IMMUTABLE'; end if;
 if payload->>'wallet_id' is not null and not exists(select 1 from public.wallets where user_id=uid and id=(payload->>'wallet_id')::uuid and not archived) then raise exception 'INVALID_WALLET'; end if;
 category_type:=case when payload->>'kind'='rule' then payload->>'entry_kind' else 'expense' end;
 if payload->>'category_id' is not null and not exists(select 1 from public.categories where user_id=uid and id=(payload->>'category_id')::uuid and type=category_type) then raise exception 'INVALID_CATEGORY'; end if;
 if payload->>'funding_id' is not null and not exists(select 1 from public.planning_funds where user_id=uid and id=(payload->>'funding_id')::uuid) then raise exception 'INVALID_FUND'; end if;
 if payload->>'kind' in ('bill','reservation') and payload->>'funding_id' is not null and not exists(select 1 from public.planning_funds where user_id=uid and id=(payload->>'funding_id')::uuid and wallet_id=(payload->>'wallet_id')::uuid) then raise exception 'FUND_WALLET_MISMATCH'; end if;
 if entity is null then
 insert into public.planning_items(user_id,kind,name,amount,category_id,wallet_id,funding_id,due_on,next_on,frequency,entry_kind,active,interval_days,notes,priority)
 values(uid,payload->>'kind',btrim(payload->>'name'),(payload->>'amount')::bigint,(payload->>'category_id')::uuid,(payload->>'wallet_id')::uuid,(payload->>'funding_id')::uuid,(payload->>'due_on')::date,(payload->>'due_on')::date,payload->>'frequency',payload->>'entry_kind',(payload->>'active')::boolean,coalesce((payload->>'interval_days')::integer,1),coalesce(payload->>'notes',''),coalesce(payload->>'priority','normal')) returning id into entity;
 else
 update public.planning_items set name=btrim(payload->>'name'),amount=(payload->>'amount')::bigint,category_id=(payload->>'category_id')::uuid,wallet_id=(payload->>'wallet_id')::uuid,funding_id=(payload->>'funding_id')::uuid,due_on=(payload->>'due_on')::date,frequency=payload->>'frequency',entry_kind=payload->>'entry_kind',active=(payload->>'active')::boolean,interval_days=coalesce((payload->>'interval_days')::integer,1),notes=coalesce(payload->>'notes',''),priority=coalesce(payload->>'priority','normal'),version=version+1 where user_id=uid and id=entity;
 end if;
 elsif operation='payment.restore' then
 if old.kind not in ('bill','reservation') then raise exception 'INVALID_OPERATION'; end if;
 select transaction_id into tx from public.planning_occurrences where user_id=uid and item_id=entity and occurred_on=date '0001-01-01';
 if tx is null then raise exception 'NOT_FOUND'; end if;
 if not exists(select 1 from public.transactions t join public.wallets w on w.id=t.wallet_id and w.user_id=t.user_id where t.id=tx and t.user_id=uid and not w.archived) then raise exception 'INVALID_WALLET'; end if;
 update public.transactions set deleted_at=null,version=version+1 where user_id=uid and id=tx and deleted_at is not null;
 elsif operation in ('bill.pay','reservation.fulfill','rule.run') then
 if old.id is null or not old.active or (operation='bill.pay' and old.kind<>'bill') or (operation='reservation.fulfill' and old.kind<>'reservation') or (operation='rule.run' and old.kind<>'rule') then raise exception 'INVALID_OPERATION'; end if;
 day:=case when old.kind<>'rule' then today else old.next_on end;
 loop
 exit when day>today or n>=100;
 if not exists(select 1 from public.planning_occurrences where user_id=uid and item_id=entity and occurred_on=case when old.kind<>'rule' then date '0001-01-01' else day end) then
 tx:=public.finance_mutate('entry.save',jsonb_build_object('kind',case when old.kind<>'rule' then 'expense' else old.entry_kind end,'wallet_id',old.wallet_id,'destination_wallet_id',null,'category_id',old.category_id,'refund_of',null,'amount',old.amount::text,'description',old.name,'notes','Planning: '||entity::text,'occurred_on',day::text),gen_random_uuid());
 insert into public.planning_occurrences values(uid,entity,case when old.kind<>'rule' then date '0001-01-01' else day end,tx);
 if old.kind='rule' then update public.transactions set source='recurring' where user_id=uid and id=tx; end if;
 end if;
 n:=n+1;
 exit when old.kind<>'rule';
 if old.frequency='daily' then day:=day+1;
 elsif old.frequency='weekly' then day:=day+7;
 elsif old.frequency='custom' then day:=day+old.interval_days;
 elsif old.frequency='yearly' then day:=make_date(extract(year from day)::integer+1,extract(month from old.due_on)::integer,1)+least(extract(day from old.due_on)::integer,extract(day from make_date(extract(year from day)::integer+1,extract(month from old.due_on)::integer,1)+interval '1 month - 1 day')::integer)-1;
 else day:=(date_trunc('month',day)+interval '1 month')::date+least(extract(day from old.due_on)::integer,extract(day from date_trunc('month',day)+interval '2 months - 1 day')::integer)-1;
 end if;
 end loop;
 if old.kind='rule' then update public.planning_items set next_on=day,version=version+1 where user_id=uid and id=entity; end if;
 else raise exception 'INVALID_OPERATION'; end if;
 end if;
 insert into public.finance_requests(user_id,request_key,operation,payload,entity_id) values(uid,request_key,operation,payload,entity);
 return entity;
end$$;

-- One statement, same MVCC snapshot as the ledger. Plans do not fabricate cash.
create function public.planning_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select public.finance_snapshot() || jsonb_build_object(
 'plans',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('amount',p.amount::text) order by due_on,id) from public.planning_items p where user_id=auth.uid()),'[]'::jsonb),
 'funds',coalesce((select jsonb_agg(to_jsonb(f)||jsonb_build_object('amount',f.amount::text)) from public.planning_funds f where user_id=auth.uid()),'[]'::jsonb),
 'occurrences',coalesce((select jsonb_agg(to_jsonb(o)) from public.planning_occurrences o where user_id=auth.uid()),'[]'::jsonb),
 'reads',coalesce((select jsonb_agg(key) from public.notification_reads where user_id=auth.uid()),'[]'::jsonb),
 'spending_until',(select spending_until from public.user_settings where user_id=auth.uid()),
 'timezone',(select timezone from public.user_settings where user_id=auth.uid()),
 'expected_income',(select monthly_income_estimate::text from public.user_settings where user_id=auth.uid()),
 'contributions',coalesce((select jsonb_agg(to_jsonb(c)||jsonb_build_object('amount',c.amount::text) order by created_at,id) from public.goal_contributions c where user_id=auth.uid()),'[]'::jsonb));
$$;
revoke all on function public.planning_mutate(text,jsonb,uuid),public.planning_snapshot() from public,anon,authenticated;
grant execute on function public.planning_mutate(text,jsonb,uuid),public.planning_snapshot() to authenticated;
commit;
