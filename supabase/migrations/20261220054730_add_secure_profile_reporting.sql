create or replace function public.report_user(
  p_reported_user_id uuid,
  p_reason text,
  p_details text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_reporter_id uuid := auth.uid();
  v_report_id uuid;
  v_reason text := trim(coalesce(p_reason, ''));
  v_details text := nullif(trim(coalesce(p_details, '')), '');
begin
  if v_reporter_id is null then
    raise exception 'Authentication required';
  end if;
  if p_reported_user_id is null or p_reported_user_id = v_reporter_id then
    raise exception 'You cannot report your own profile';
  end if;
  if not exists (select 1 from public.profiles where id = p_reported_user_id) then
    raise exception 'Profile not found';
  end if;
  if length(v_reason) < 2 or length(v_reason) > 80 then
    raise exception 'Choose a valid report reason';
  end if;
  if v_details is not null and length(v_details) > 1000 then
    raise exception 'Report details are too long';
  end if;
  if exists (
    select 1
    from public.reports r
    where r.reporter_id = v_reporter_id
      and r.reported_user_id = p_reported_user_id
      and r.post_id is null
      and r.comment_id is null
      and r.group_id is null
      and r.status in ('open', 'reviewing')
  ) then
    raise exception 'You already have an open report for this profile';
  end if;

  insert into public.reports (reporter_id, reported_user_id, reason, details, status)
  values (v_reporter_id, p_reported_user_id, v_reason, v_details, 'open')
  returning id into v_report_id;

  return v_report_id;
end;
$function$;

revoke all on function public.report_user(uuid, text, text) from public, anon;
grant execute on function public.report_user(uuid, text, text) to authenticated;
