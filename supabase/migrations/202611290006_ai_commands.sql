-- Apply once after 005. Backward-compatible command proposals/atomic confirmation.
begin;
alter table public.ai_usage drop constraint ai_usage_task_check;
alter table public.ai_usage add constraint ai_usage_task_check check(task in ('extract','chat','budget','command'));
alter table public.ai_drafts drop constraint ai_drafts_kind_check;
alter table public.ai_drafts add constraint ai_drafts_kind_check check(kind in ('extract','budget','command'));
alter table public.ai_drafts add column discarded boolean not null default false;
create function public.ai_discard_draft(draft_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();d public.ai_drafts%rowtype;begin
 if uid is null then raise exception 'UNAUTHORIZED';end if;
 perform 1 from public.profiles where id=uid for update;
 select * into d from public.ai_drafts where id=draft_id and user_id=uid for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if d.applied then raise exception 'ALREADY_APPLIED';end if;
 update public.ai_drafts set discarded=true,payload='{}'::jsonb where id=draft_id and user_id=uid;
end$$;
revoke all on function public.ai_discard_draft(uuid) from public,anon,authenticated;
grant execute on function public.ai_discard_draft(uuid) to authenticated;

create function public.ai_command_revision() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'wallets',coalesce((select jsonb_agg(jsonb_build_array(id,version) order by id) from public.wallets where user_id=auth.uid()),'[]'::jsonb),
 'transactions',coalesce((select jsonb_agg(jsonb_build_array(id,version) order by id) from public.transactions where user_id=auth.uid() and deleted_at is null),'[]'::jsonb),
 'plans',coalesce((select jsonb_agg(jsonb_build_array(id,version) order by id) from public.planning_items where user_id=auth.uid()),'[]'::jsonb),
 'funds',coalesce((select jsonb_agg(jsonb_build_array(id,version) order by id) from public.planning_funds where user_id=auth.uid()),'[]'::jsonb),
 'occurrences',coalesce((select jsonb_agg(jsonb_build_array(item_id,transaction_id,occurred_on::text) order by item_id,transaction_id,occurred_on) from public.planning_occurrences where user_id=auth.uid()),'[]'::jsonb));
$$;
revoke all on function public.ai_command_revision() from public,anon,authenticated;

alter function public.ai_state() rename to ai_state_before_commands;
revoke all on function public.ai_state_before_commands() from public,anon,authenticated;
create function public.ai_state() returns jsonb language sql stable security definer set search_path='' as $$
 select public.ai_state_before_commands()||jsonb_build_object('command_version',1);
$$;

alter function public.ai_request_finish(uuid,text,jsonb,text,uuid) rename to ai_request_finish_before_commands;
revoke all on function public.ai_request_finish_before_commands(uuid,text,jsonb,text,uuid) from public,anon,authenticated;
create function public.ai_request_finish(request_id uuid,outcome text,result jsonb,prompt_text text default '',conversation uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();u public.ai_usage%rowtype;entity uuid;begin
 if uid is null then raise exception 'UNAUTHORIZED';end if;
 perform 1 from public.profiles where id=uid for update;
 select * into u from public.ai_usage where id=request_id and user_id=uid for update;
 if not found or u.status<>'reserved' or outcome not in ('success','error') then raise exception 'INVALID_REQUEST';end if;
 if u.task<>'command' then return public.ai_request_finish_before_commands(request_id,outcome,result,prompt_text,conversation);end if;
 if outcome='error' then update public.ai_usage set status='error' where id=request_id and user_id=uid;return null;end if;
 if result->'revision' is distinct from public.ai_command_revision() then raise exception 'STALE_VERSION';end if;
 if jsonb_typeof(result->'actions') is distinct from 'array' or jsonb_array_length(result->'actions')>5 then raise exception 'INVALID_INPUT';end if;
 update public.ai_usage set status='success' where id=request_id and user_id=uid;
 if jsonb_array_length(result->'actions')=0 then return null;end if;
 insert into public.ai_drafts(user_id,request_id,kind,payload) values(uid,request_id,'command',result) returning id into entity;return entity;
end$$;

alter function public.ai_confirm(uuid,boolean,jsonb,uuid) rename to ai_confirm_before_commands;
-- PL/pgSQL parameter qualification uses the function name, not its OID.
-- Repair that static qualifier after preserving the legacy implementation.
do $repair$ declare definition text;begin
 select pg_get_functiondef('public.ai_confirm_before_commands(uuid,boolean,jsonb,uuid)'::regprocedure) into definition;
 execute replace(definition,'ai_confirm.request_key','ai_confirm_before_commands.request_key');
end $repair$;
revoke all on function public.ai_confirm_before_commands(uuid,boolean,jsonb,uuid) from public,anon,authenticated;
create function public.ai_confirm(draft_id uuid,confirmed boolean,payload jsonb,request_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();d public.ai_drafts%rowtype;r public.finance_requests%rowtype;receipt_payload jsonb;item jsonb;p jsonb;op text;entity uuid;destination uuid;source_balance numeric;zone text;today date;begin
 if uid is null then raise exception 'UNAUTHORIZED';end if;
 if confirmed is distinct from true or request_key is null then raise exception 'CONFIRMATION_REQUIRED';end if;
 perform 1 from public.profiles where id=uid for update;
 select * into d from public.ai_drafts where id=draft_id and user_id=uid for update;
 if found and d.discarded then raise exception 'DRAFT_DISCARDED';end if;
 -- Old receipt semantics remain intact, including retries after payload scrubbing.
 if not found or d.kind<>'command' then return public.ai_confirm_before_commands(draft_id,confirmed,payload,request_key);end if;
 receipt_payload:=jsonb_build_object('draft_id',draft_id,'payload',payload);
 select * into r from public.finance_requests f where f.user_id=uid and f.request_key=ai_confirm.request_key;
 if found then if r.operation<>'ai.command.confirm' or r.payload<>receipt_payload then raise exception 'IDEMPOTENCY_CONFLICT';end if;return r.entity_id;end if;
 if d.applied then raise exception 'ALREADY_APPLIED';end if;
 if d.expires_at<now() then raise exception 'DRAFT_EXPIRED';end if;
 if d.payload->'revision' is distinct from public.ai_command_revision() then raise exception 'STALE_VERSION';end if;
 if payload is distinct from d.payload->'actions' or jsonb_typeof(payload) is distinct from 'array' or jsonb_array_length(payload) not between 1 and 5 then raise exception 'INVALID_INPUT';end if;
 if (select count(distinct value) from jsonb_array_elements(payload))<>jsonb_array_length(payload) then raise exception 'AI_DUPLICATE_PROPOSAL';end if;
 select timezone into zone from public.user_settings where user_id=uid;today:=(now() at time zone zone)::date;
 for item in select value from jsonb_array_elements(payload) loop
 op:=item->>'operation';p:=item->'payload';
 if jsonb_typeof(p) is distinct from 'object' or p ? 'user_id' or item ? 'user_id' then raise exception 'INVALID_INPUT';end if;
 if op='saving.deposit' then
 if coalesce(p->>'amount','') !~ '^[1-9][0-9]*$' or (p->>'amount')::numeric>1000000000000 then raise exception 'INVALID_AMOUNT';end if;
 if not exists(select 1 from public.wallets where user_id=uid and id=(p->>'wallet_id')::uuid and not archived and include_in_total and type<>'savings') then raise exception 'INVALID_WALLET';end if;
 select w.opening_balance+coalesce((select sum(case when t.wallet_id=w.id then case when t.kind in ('expense','transfer') then -t.amount else t.amount end else t.amount end) from public.transactions t where t.user_id=uid and t.deleted_at is null and t.occurred_on<=today and (t.wallet_id=w.id or t.destination_wallet_id=w.id)),0) into source_balance from public.wallets w where user_id=uid and id=(p->>'wallet_id')::uuid;
 if source_balance<(p->>'amount')::numeric then raise exception 'INSUFFICIENT_FUNDS';end if;
 destination:=(p->>'destination_wallet_id')::uuid;
 if destination is null then
 entity:=public.finance_mutate('wallet.create',jsonb_build_object('name',p->>'name','type','savings','opening_balance','0','include_in_total',true,'color','#7567F8'),gen_random_uuid());destination:=entity;
 elsif not exists(select 1 from public.wallets where user_id=uid and id=destination and type='savings' and not archived and include_in_total) then raise exception 'INVALID_WALLET';end if;
 entity:=public.finance_mutate('entry.save',jsonb_build_object('kind','transfer','wallet_id',p->>'wallet_id','destination_wallet_id',destination,'category_id',null,'refund_of',null,'amount',p->>'amount','description','Savings','notes','','occurred_on',p->>'occurred_on'),gen_random_uuid());
 update public.transactions set source='ai' where user_id=uid and id=entity;
 elsif op in ('wallet.create','wallet.update','wallet.archive','wallet.delete','entry.save','entry.delete') then
 entity:=public.finance_mutate(op,p,gen_random_uuid());
 if op='entry.save' then update public.transactions set source='ai' where user_id=uid and id=entity;end if;
 elsif op in ('plan.save','fund.save','bill.pay','reservation.fulfill','payment.restore','rule.run','notification.read','period.save','budget.template') then
 entity:=public.planning_mutate(op,p,gen_random_uuid());
 else raise exception 'INVALID_OPERATION';end if;
 end loop;
 update public.ai_drafts set applied=true,payload='{}'::jsonb where id=draft_id and user_id=uid;
 insert into public.finance_requests values(uid,request_key,'ai.command.confirm',receipt_payload,draft_id,now());return draft_id;
end$$;
revoke all on function public.ai_state(),public.ai_request_finish(uuid,text,jsonb,text,uuid),public.ai_confirm(uuid,boolean,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.ai_state(),public.ai_request_finish(uuid,text,jsonb,text,uuid),public.ai_confirm(uuid,boolean,jsonb,uuid) to authenticated;
commit;
