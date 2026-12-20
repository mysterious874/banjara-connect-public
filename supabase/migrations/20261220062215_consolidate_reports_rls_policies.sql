-- Consolidate equivalent reports RLS policies without changing their authorization predicates.
do $$
declare
  insert_predicate text;
  select_predicate text;
begin
  select string_agg(format('(%s)', pg_get_expr(polwithcheck, polrelid)), ' OR ')
    into insert_predicate
  from pg_policy
  where polrelid = 'public.reports'::regclass
    and polcmd = 'a'
    and polname in ('reports_insert_own', 'reports_insert_profile_own');

  if insert_predicate is null then
    raise exception 'Expected reports INSERT policies were not found';
  end if;

  select string_agg(format('(%s)', pg_get_expr(polqual, polrelid)), ' OR ')
    into select_predicate
  from pg_policy
  where polrelid = 'public.reports'::regclass
    and polcmd = 'r'
    and polname in ('reports_select_admin', 'reports_select_own');

  if select_predicate is null then
    raise exception 'Expected reports SELECT policies were not found';
  end if;

  drop policy if exists reports_insert_own on public.reports;
  drop policy if exists reports_insert_profile_own on public.reports;
  drop policy if exists reports_select_admin on public.reports;
  drop policy if exists reports_select_own on public.reports;

  execute format(
    'create policy reports_insert_authenticated on public.reports for insert to authenticated with check (%s)',
    insert_predicate
  );
  execute format(
    'create policy reports_select_authenticated on public.reports for select to authenticated using (%s)',
    select_predicate
  );
end
$$;
