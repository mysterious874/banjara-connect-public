-- Avoid per-row auth.uid() evaluation on native push token RLS checks.
-- This preserves the existing owner-only access rule while allowing PostgreSQL
-- to evaluate the authenticated user id once per statement.
ALTER POLICY "Users manage their own native push tokens"
ON public.native_push_tokens
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);
