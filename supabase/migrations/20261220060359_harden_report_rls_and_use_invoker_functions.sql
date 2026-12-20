-- Allow profile reports through a narrow RLS policy and enforce one open
-- profile report per reporter/target pair at the database level.
create policy reports_insert_profile_own
  on public.reports
  for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and reported_user_id is not null
    and reported_user_id <> (select auth.uid())
    and post_id is null
    and comment_id is null
    and group_id is null
    and group_message_id is null
    and length(trim(reason)) between 2 and 80
    and (details is null or length(details) <= 1000)
  );

create unique index if not exists reports_one_open_profile_report_per_reporter
  on public.reports (reporter_id, reported_user_id)
  where reported_user_id is not null
    and post_id is null
    and comment_id is null
    and group_id is null
    and group_message_id is null
    and status in ('open', 'reviewing');

create policy reports_select_admin
  on public.reports
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin = true
    )
  );

create policy reports_update_admin
  on public.reports
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin = true
    )
  );

create or replace function public.report_user(
  p_reported_user_id uuid,
  p_reason text,
  p_details text default null
)
returns uuid
language plpgsql
security invoker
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
      and r.group_message_id is null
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

create or replace function public.load_admin_reports(
  p_limit integer default 50,
  p_offset integer default 0
)
returns setof public.reports
language plpgsql
security invoker
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin = true
  ) then
    raise exception 'Administrator access required';
  end if;

  return query
    select r.*
    from public.reports r
    order by r.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
    offset greatest(coalesce(p_offset, 0), 0);
end;
$function$;

create or replace function public.update_admin_report(
  p_report_id uuid,
  p_status text
)
returns void
language plpgsql
security invoker
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin = true
  ) then
    raise exception 'Administrator access required';
  end if;
  if p_status not in ('reviewing', 'resolved', 'dismissed') then
    raise exception 'Invalid report status';
  end if;

  update public.reports
  set status = p_status,
      resolved_at = case when p_status in ('resolved', 'dismissed') then now() else null end
  where id = p_report_id;

  if not found then
    raise exception 'Report not found';
  end if;
end;
$function$;
