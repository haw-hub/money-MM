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
