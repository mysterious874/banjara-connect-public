-- Prevent authenticated callers from using membership helper RPCs to enumerate other users.
create or replace function public.is_community_group_admin(
  p_group_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $function$
  select p_user_id = auth.uid()
     and exists (
       select 1
       from public.community_group_members
       where group_id = p_group_id
         and user_id = auth.uid()
         and role = 'admin'
     );
$function$;

create or replace function public.is_community_group_member(
  p_group_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $function$
  select p_user_id = auth.uid()
     and exists (
       select 1
       from public.community_group_members
       where group_id = p_group_id
         and user_id = auth.uid()
     );
$function$;
