ALTER TABLE public.profiles ADD COLUMN banner_path text;
CREATE POLICY profile_media_read ON storage.objects FOR SELECT USING (bucket_id = 'profile-media');
CREATE POLICY profile_media_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'profile-media' AND (storage.foldername(name))[1] = auth.uid()::text AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp'));
CREATE POLICY profile_media_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'profile-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE TABLE public.place_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (place_id, user_id)
);
GRANT SELECT ON public.place_ratings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.place_ratings TO authenticated;
GRANT ALL ON public.place_ratings TO service_role;
ALTER TABLE public.place_ratings ENABLE ROW LEVEL SECURITY;
CREATE POLICY ratings_read ON public.place_ratings FOR SELECT USING (EXISTS (SELECT 1 FROM public.places p WHERE p.id = place_id AND p.status = 'approved'));
CREATE POLICY ratings_insert ON public.place_ratings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.places p WHERE p.id = place_id AND p.status = 'approved') AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND banned));
CREATE POLICY ratings_update ON public.place_ratings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.places p WHERE p.id = place_id AND p.status = 'approved') AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND banned));
CREATE POLICY ratings_delete ON public.place_ratings FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.community_score(_places bigint, _photos bigint, _comments bigint, _views bigint)
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = public AS $$ SELECT _places * 10 + _photos * 2 + _comments * 10 + _views * 5 $$;
GRANT EXECUTE ON FUNCTION public.community_score(bigint,bigint,bigint,bigint) TO anon, authenticated;
CREATE OR REPLACE VIEW public.leaderboard WITH (security_invoker = true) AS
SELECT p.id AS user_id, p.username, p.avatar_url,
  COALESCE(pl.places_count,0) AS places_count,
  COALESCE(ph.photos_count,0) AS photos_count,
  public.community_score(COALESCE(pl.places_count,0), COALESCE(ph.photos_count,0), COALESCE(c.comments_count,0), COALESCE(pl.views_count,0)) AS score
FROM public.profiles p
LEFT JOIN (SELECT author_id, count(*) AS places_count, sum(views_count)::bigint AS views_count FROM public.places WHERE status='approved' GROUP BY author_id) pl ON pl.author_id = p.id
LEFT JOIN (SELECT pp.uploaded_by, count(*) AS photos_count FROM public.place_photos pp JOIN public.places s ON s.id = pp.place_id AND s.status='approved' GROUP BY pp.uploaded_by) ph ON ph.uploaded_by = p.id
LEFT JOIN (SELECT c.author_id, count(*) AS comments_count FROM public.comments c JOIN public.places s ON s.id = c.place_id AND s.status='approved' GROUP BY c.author_id) c ON c.author_id = p.id;
GRANT SELECT ON public.leaderboard TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.increment_place_views(_place_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v integer; a uuid; t integer; b_id uuid;
BEGIN
  UPDATE public.places SET views_count = views_count + 1 WHERE id = _place_id AND status = 'approved' RETURNING views_count, author_id INTO v, a;
  IF v IS NULL THEN RETURN 0; END IF;
  FOREACH t IN ARRAY ARRAY[50,100,500,1000] LOOP
    IF v = t THEN
      SELECT id INTO b_id FROM public.badges WHERE name = t || ' wyświetleń';
      IF b_id IS NOT NULL THEN
        INSERT INTO public.user_badges (user_id,badge_id,awarded_by) VALUES (a,b_id,a) ON CONFLICT (user_id,badge_id) DO NOTHING;
      END IF;
    END IF;
  END LOOP;
  RETURN v;
END; $$;
GRANT EXECUTE ON FUNCTION public.increment_place_views(uuid) TO anon, authenticated;
REVOKE UPDATE ON public.places FROM authenticated;
GRANT UPDATE (title, description, city, lat, lng, dangers, status, reject_reason, reviewed_by) ON public.places TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE base_name text;
BEGIN
  base_name := left(COALESCE(NULLIF(NEW.raw_user_meta_data->>'username',''), NULLIF(NEW.raw_user_meta_data->>'full_name',''), NULLIF(split_part(NEW.email,'@',1),''), 'Eksplorator'), 21);
  IF lower(base_name) IN ('owner','admin','administrator') OR EXISTS (SELECT 1 FROM public.profiles WHERE username = base_name) THEN
    base_name := base_name || '_' || substr(NEW.id::text,1,8);
  END IF;
  INSERT INTO public.profiles (id,username) VALUES (NEW.id,base_name) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id,role) VALUES (NEW.id,'user') ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;