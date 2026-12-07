DROP POLICY follows_read ON public.follows;
CREATE POLICY follows_read_participants ON public.follows
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = follower_id OR (select auth.uid()) = following_id);
REVOKE SELECT ON public.follows FROM anon;

CREATE OR REPLACE FUNCTION public.get_follow_counts(target_id uuid)
RETURNS TABLE (followers bigint, following bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    (SELECT count(*) FROM public.follows WHERE following_id = target_id),
    (SELECT count(*) FROM public.follows WHERE follower_id = target_id);
$$;
REVOKE ALL ON FUNCTION public.get_follow_counts(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_follow_counts(uuid) TO anon, authenticated, service_role;