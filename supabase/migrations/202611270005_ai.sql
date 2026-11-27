-- Phase 5 only. No API keys or service role are stored or required here.
begin;
alter table public.transactions drop constraint transactions_source_check;
alter table public.transactions add constraint transactions_source_check check(source in ('manual','recurring','ai'));
create table public.ai_preferences(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 allow_gemini boolean not null default false,allow_groq boolean not null default false,
 share_summary boolean not null default false,save_history boolean not null default false
);
create table public.ai_policy(
 singleton boolean primary key default true check(singleton),user_limit integer not null check(user_limit between 1 and 100),
 global_limit integer not null check(global_limit between 1 and 1000)
);
insert into public.ai_policy values(true,20,100);
create table public.ai_global_usage(day date primary key,used integer not null default 0);
create table public.ai_usage(
 id uuid primary key,user_id uuid not null references public.profiles(id) on delete cascade,day date not null,
 provider text not null check(provider in ('gemini','groq')),model text not null check(char_length(model) between 1 and 100),
 task text not null check(task in ('extract','chat','budget')),status text not null default 'reserved' check(status in ('reserved','success','error')),
 created_at timestamptz not null default now(),unique(user_id,id)
);
create index ai_usage_owner_day on public.ai_usage(user_id,day);
create table public.ai_drafts(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,
 request_id uuid not null unique,kind text not null check(kind in ('extract','budget')),payload jsonb not null,
 applied boolean not null default false,expires_at timestamptz not null default now()+interval '24 hours',
 unique(user_id,id),foreign key(user_id,request_id) references public.ai_usage(user_id,id)
);
create table public.ai_conversations(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,
 title text not null check(char_length(title) between 1 and 80),created_at timestamptz not null default now(),unique(user_id,id)
);
create table public.ai_messages(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,
 conversation_id uuid not null,role text not null check(role in ('user','assistant')),content text not null check(char_length(content) between 1 and 6000),
 created_at timestamptz not null default now(),foreign key(user_id,conversation_id) references public.ai_conversations(user_id,id) on delete cascade
);
do $$declare tab text;begin
 foreach tab in array array['ai_preferences','ai_usage','ai_drafts','ai_conversations','ai_messages'] loop
 execute format('alter table public.%I enable row level security',tab);
 execute format('alter table public.%I force row level security',tab);
 execute format('create policy owner_select on public.%I for select to authenticated using((select auth.uid())=user_id)',tab);
 execute format('revoke all on public.%I from public,anon,authenticated',tab);
 execute format('grant select on public.%I to authenticated',tab);
 end loop;
end$$;
alter table public.ai_policy enable row level security;
alter table public.ai_global_usage enable row level security;
revoke all on public.ai_policy,public.ai_global_usage from public,anon,authenticated;

create function public.ai_state() returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();quota_day date:=(now() at time zone 'UTC')::date;begin
 if uid is null then raise exception 'UNAUTHORIZED'; end if;
 return jsonb_build_object(
 'preferences',coalesce((select to_jsonb(p)-'user_id' from public.ai_preferences p where user_id=uid),'{}'::jsonb),
 'used',(select count(*) from public.ai_usage u where user_id=uid and u.day=quota_day),
 'limit',(select user_limit from public.ai_policy),
 'conversations',coalesce((select jsonb_agg(to_jsonb(c)-'user_id' order by created_at desc) from (select * from public.ai_conversations where user_id=uid order by created_at desc limit 30)c),'[]'::jsonb));
end$$;
create function public.ai_settings_save(payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();begin
 if uid is null or payload ? 'user_id' then raise exception 'UNAUTHORIZED'; end if;
 perform 1 from public.profiles where id=uid for update;
 insert into public.ai_preferences values(uid,(payload->>'allow_gemini')::boolean,(payload->>'allow_groq')::boolean,(payload->>'share_summary')::boolean,(payload->>'save_history')::boolean)
 on conflict(user_id) do update set allow_gemini=excluded.allow_gemini,allow_groq=excluded.allow_groq,share_summary=excluded.share_summary,save_history=excluded.save_history;
end$$;
create function public.ai_request_begin(request_id uuid,provider_name text,model_name text,task_name text,requested_user_limit integer,requested_global_limit integer) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();prefs public.ai_preferences%rowtype;policy public.ai_policy%rowtype;quota_day date:=(now() at time zone 'UTC')::date;count_user integer;count_global integer;begin
 if uid is null then raise exception 'UNAUTHORIZED'; end if;
 perform 1 from public.profiles where id=uid for update;
 select * into prefs from public.ai_preferences where user_id=uid;
 if (provider_name='gemini' and not coalesce(prefs.allow_gemini,false)) or (provider_name='groq' and not coalesce(prefs.allow_groq,false)) or provider_name not in ('gemini','groq') then raise exception 'CONSENT_REQUIRED'; end if;
 if task_name in ('chat','budget') and not coalesce(prefs.share_summary,false) then raise exception 'SUMMARY_CONSENT_REQUIRED'; end if;
 if exists(select 1 from public.ai_usage where id=request_id) then raise exception 'REQUEST_ALREADY_USED'; end if;
 select * into policy from public.ai_policy;
 insert into public.ai_global_usage values(quota_day,0) on conflict do nothing;
 select used into count_global from public.ai_global_usage g where g.day=quota_day for update;
 select count(*) into count_user from public.ai_usage u where user_id=uid and u.day=quota_day;
 if requested_user_limit is null or requested_global_limit is null or requested_user_limit<1 or requested_global_limit<1 then raise exception 'INVALID_LIMIT'; end if;
 if count_user>=least(policy.user_limit,requested_user_limit) or count_global>=least(policy.global_limit,requested_global_limit) then raise exception 'AI_QUOTA_EXCEEDED'; end if;
 insert into public.ai_usage(id,user_id,day,provider,model,task) values(request_id,uid,quota_day,provider_name,model_name,task_name);
 update public.ai_global_usage g set used=used+1 where g.day=quota_day;
 -- Expired proposals are private transient artifacts, never ledger records.
 delete from public.ai_drafts where user_id=uid and expires_at<now();
end$$;
create function public.ai_request_finish(request_id uuid,outcome text,result jsonb,prompt_text text default '',conversation uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();usage public.ai_usage%rowtype;entity uuid;begin
 if uid is null then raise exception 'UNAUTHORIZED'; end if;
 perform 1 from public.profiles where id=uid for update;
 select * into usage from public.ai_usage where id=request_id and user_id=uid for update;
 if not found or usage.status<>'reserved' or outcome not in ('success','error') then raise exception 'INVALID_REQUEST'; end if;
 update public.ai_usage set status=outcome where id=request_id and user_id=uid;
 if outcome='error' then return null; end if;
 if usage.task in ('extract','budget') then
 insert into public.ai_drafts(user_id,request_id,kind,payload) values(uid,request_id,usage.task,result) returning id into entity;
 elsif coalesce((select save_history from public.ai_preferences where user_id=uid),false) then
 entity:=conversation;
 if entity is null then insert into public.ai_conversations(user_id,title) values(uid,left(prompt_text,80)) returning id into entity;
 elsif not exists(select 1 from public.ai_conversations where user_id=uid and id=entity) then raise exception 'NOT_FOUND'; end if;
 insert into public.ai_messages(user_id,conversation_id,role,content) values(uid,entity,'user',prompt_text),(uid,entity,'assistant',result->>'answer');
 end if;
 return entity;
end$$;
create function public.ai_delete_conversation(conversation uuid) returns void language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'UNAUTHORIZED'; end if;
 delete from public.ai_conversations where id=conversation and user_id=auth.uid();end$$;

create function public.ai_confirm(draft_id uuid,confirmed boolean,payload jsonb,request_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();draft public.ai_drafts%rowtype;receipt public.finance_requests%rowtype;item jsonb;entity uuid;receipt_payload jsonb;begin
 if uid is null then raise exception 'UNAUTHORIZED'; end if;
 if confirmed is distinct from true or request_key is null then raise exception 'CONFIRMATION_REQUIRED'; end if;
 perform 1 from public.profiles where id=uid for update;
 receipt_payload:=jsonb_build_object('draft_id',draft_id,'payload',payload);
 select * into receipt from public.finance_requests r where r.user_id=uid and r.request_key=ai_confirm.request_key;
 if found then if receipt.operation<>'ai.confirm' or receipt.payload<>receipt_payload then raise exception 'IDEMPOTENCY_CONFLICT'; end if;return receipt.entity_id;end if;
 select * into draft from public.ai_drafts where user_id=uid and id=draft_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if draft.applied then raise exception 'ALREADY_APPLIED'; end if;
 if draft.expires_at<now() then raise exception 'DRAFT_EXPIRED'; end if;
 if jsonb_typeof(payload) is distinct from 'array' or jsonb_array_length(payload) not between 1 and 20 then raise exception 'INVALID_INPUT'; end if;
 if (select count(distinct value) from jsonb_array_elements(payload))<>jsonb_array_length(payload) then raise exception 'AI_DUPLICATE_PROPOSAL'; end if;
 for item in select value from jsonb_array_elements(payload) loop
 if item ? 'user_id' then raise exception 'INVALID_INPUT'; end if;
 if draft.kind='extract' then
 if item ? 'id' or item ? 'version' or item->>'kind' not in ('income','expense','transfer') then raise exception 'INVALID_INPUT'; end if;
 entity:=public.finance_mutate('entry.save',item,gen_random_uuid());
 update public.transactions set source='ai' where user_id=uid and id=entity;
 else
 if item->>'kind' is distinct from 'budget' then raise exception 'INVALID_INPUT'; end if;
 entity:=public.planning_mutate('plan.save',item,gen_random_uuid());
 end if;
 end loop;
 update public.ai_drafts set applied=true,payload='{}'::jsonb where user_id=uid and id=draft_id;
 insert into public.finance_requests values(uid,request_key,'ai.confirm',receipt_payload,draft_id,now());
 return draft_id;
end$$;
revoke all on function public.ai_state(),public.ai_settings_save(jsonb),public.ai_request_begin(uuid,text,text,text,integer,integer),public.ai_request_finish(uuid,text,jsonb,text,uuid),public.ai_delete_conversation(uuid),public.ai_confirm(uuid,boolean,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.ai_state(),public.ai_settings_save(jsonb),public.ai_request_begin(uuid,text,text,text,integer,integer),public.ai_request_finish(uuid,text,jsonb,text,uuid),public.ai_delete_conversation(uuid),public.ai_confirm(uuid,boolean,jsonb,uuid) to authenticated;
commit;
