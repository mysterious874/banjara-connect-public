-- Prevent authenticated users from assigning themselves privileged profile flags.
REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (username, display_name, avatar_url, bio, location)
  ON TABLE public.profiles TO authenticated;

-- Profile creation is handled by the trusted auth.users trigger.
-- Allow clients to insert only non-privileged profile fields.
REVOKE INSERT ON TABLE public.profiles FROM authenticated;
GRANT INSERT (id, username, display_name, avatar_url, bio, location)
  ON TABLE public.profiles TO authenticated;

-- Direct membership inserts may only create ordinary member records.
-- Admin assignment remains available through existing authorized
-- SECURITY DEFINER group-creation and role-management functions.
DROP POLICY IF EXISTS "users can join groups" ON public.community_group_members;
CREATE POLICY "users can join groups"
  ON public.community_group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND role = 'member'
  );
