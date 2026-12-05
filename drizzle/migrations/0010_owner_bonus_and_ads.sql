ALTER TABLE public.profiles ADD COLUMN bonus_points integer NOT NULL DEFAULT 0, ADD COLUMN bonus_followers integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.guard_profile_ban_fields() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.banned IS DISTINCT FROM OLD.banned OR
    NEW.ban_reason IS DISTINCT FROM OLD.ban_reason OR
    NEW.banned_until IS DISTINCT FROM OLD.banned_until OR
    NEW.bonus_points IS DISTINCT FROM OLD.bonus_points OR
    NEW.bonus_followers IS DISTINCT FROM OLD.bonus_followers) THEN
    RAISE EXCEPTION 'Not allowed to change ban fields';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE VIEW public.leaderboard AS
SELECT p.id AS user_id, p.username, p.avatar_url,
  COALESCE(pl.places_count, 0::bigint) AS places_count,
  COALESCE(ph.photos_count, 0::bigint) AS photos_count,
  community_score(COALESCE(pl.places_count, 0::bigint), COALESCE(ph.photos_count, 0::bigint), COALESCE(c.comments_count, 0::bigint), COALESCE(pl.views_count, 0::bigint)) + p.bonus_points AS score
FROM profiles p
LEFT JOIN (SELECT author_id, count(*) AS places_count, sum(views_count) AS views_count FROM places WHERE status = 'approved'::place_status GROUP BY author_id) pl ON pl.author_id = p.id
LEFT JOIN (SELECT pp.uploaded_by, count(*) AS photos_count FROM place_photos pp JOIN places s ON s.id = pp.place_id AND s.status = 'approved'::place_status GROUP BY pp.uploaded_by) ph ON ph.uploaded_by = p.id
LEFT JOIN (SELECT c_1.author_id, count(*) AS comments_count FROM comments c_1 JOIN places s ON s.id = c_1.place_id AND s.status = 'approved'::place_status GROUP BY c_1.author_id) c ON c.author_id = p.id;

CREATE TABLE public.ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  image_url text NOT NULL DEFAULT '',
  link_url text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ads TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ads TO authenticated;
GRANT ALL ON public.ads TO service_role;
ALTER TABLE public.ads ENABLE ROW LEVEL SECURITY;
CREATE POLICY ads_read ON public.ads FOR SELECT TO anon USING (active);
CREATE POLICY ads_auth_read ON public.ads FOR SELECT TO authenticated USING (active OR (select public.has_role((select auth.uid()), 'owner')));
CREATE POLICY ads_owner_insert ON public.ads FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'owner')) AND link_url LIKE 'https://%');
CREATE POLICY ads_owner_update ON public.ads FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'owner'))) WITH CHECK ((select public.has_role((select auth.uid()), 'owner')) AND link_url LIKE 'https://%');
CREATE POLICY ads_owner_delete ON public.ads FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'owner')));