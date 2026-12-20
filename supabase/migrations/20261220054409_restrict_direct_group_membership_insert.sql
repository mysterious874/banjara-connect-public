-- Users may join as ordinary members, but cannot supply a role value.
-- Trusted SECURITY DEFINER group-management functions continue to work.
REVOKE INSERT ON TABLE public.community_group_members FROM authenticated;
GRANT INSERT (group_id, user_id)
  ON TABLE public.community_group_members TO authenticated;
