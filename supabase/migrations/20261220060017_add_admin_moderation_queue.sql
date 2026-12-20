create or replace function public.load_admin_reports(
  p_limit integer default 50,
  p_offset integer default 0
)
returns setof public.reports
language plpgsql
security definer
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
security definer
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

revoke all on function public.load_admin_reports(integer, integer) from public, anon;
revoke all on function public.update_admin_report(uuid, text) from public, anon;
grant execute on function public.load_admin_reports(integer, integer) to authenticated;
grant execute on function public.update_admin_report(uuid, text) to authenticated;
