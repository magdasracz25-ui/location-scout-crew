CREATE TYPE public.app_role AS ENUM ('owner','admin','user');
CREATE TYPE public.place_status AS ENUM ('pending','approved','rejected');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  bio text,
  avatar_url text,
  banned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_public_read" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "profiles_self_insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT ON public.user_roles TO anon;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "roles_public_read" ON public.user_roles FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('owner','admin'))
$$;

CREATE TABLE public.badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT 'award',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.badges TO authenticated, anon;
GRANT ALL ON public.badges TO service_role;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "badges_public_read" ON public.badges FOR SELECT USING (true);

CREATE TABLE public.user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  awarded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, badge_id)
);
GRANT SELECT ON public.user_badges TO authenticated, anon;
GRANT ALL ON public.user_badges TO service_role;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_badges_public_read" ON public.user_badges FOR SELECT USING (true);

INSERT INTO public.badges (name, description, icon) VALUES
  ('Legenda platformy','Dużo zrobił dla naszej platformy','crown'),
  ('Weteran urbexu','Odwiedził dziesiątki opuszczonych miejsc','skull'),
  ('Fotograf','Świetne zdjęcia z eksploracji','camera'),
  ('Zwiadowca','Odkrywa nowe, nieznane lokalizacje','compass');

CREATE TABLE public.places (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  city text,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  dangers text[] NOT NULL DEFAULT '{}',
  status public.place_status NOT NULL DEFAULT 'pending',
  reject_reason text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.places TO authenticated;
GRANT SELECT ON public.places TO anon;
GRANT ALL ON public.places TO service_role;
ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;
CREATE POLICY "places_public_read" ON public.places FOR SELECT USING (status = 'approved');
CREATE POLICY "places_own_read" ON public.places FOR SELECT TO authenticated USING (auth.uid() = author_id);
CREATE POLICY "places_staff_read" ON public.places FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "places_insert" ON public.places FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "places_own_update" ON public.places FOR UPDATE TO authenticated USING (auth.uid() = author_id) WITH CHECK (auth.uid() = author_id);
CREATE POLICY "places_staff_update" ON public.places FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "places_own_delete" ON public.places FOR DELETE TO authenticated USING (auth.uid() = author_id);
CREATE POLICY "places_staff_delete" ON public.places FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.place_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.place_photos TO authenticated;
GRANT SELECT ON public.place_photos TO anon;
GRANT ALL ON public.place_photos TO service_role;
ALTER TABLE public.place_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "photos_public_read" ON public.place_photos FOR SELECT USING (true);
CREATE POLICY "photos_insert" ON public.place_photos FOR INSERT TO authenticated WITH CHECK (auth.uid() = uploaded_by);
CREATE POLICY "photos_own_delete" ON public.place_photos FOR DELETE TO authenticated USING (auth.uid() = uploaded_by);
CREATE POLICY "photos_staff_delete" ON public.place_photos FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  is_danger boolean NOT NULL DEFAULT false,
  danger_cancelled boolean NOT NULL DEFAULT false,
  visited boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.comments TO authenticated;
GRANT SELECT ON public.comments TO anon;
GRANT ALL ON public.comments TO service_role;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "comments_public_read" ON public.comments FOR SELECT USING (true);
CREATE POLICY "comments_insert" ON public.comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "comments_own_delete" ON public.comments FOR DELETE TO authenticated USING (auth.uid() = author_id);
CREATE POLICY "comments_staff_update" ON public.comments FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "comments_staff_delete" ON public.comments FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "messages_read" ON public.messages FOR SELECT TO authenticated USING (auth.uid() = sender_id OR auth.uid() = recipient_id);
CREATE POLICY "messages_insert" ON public.messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "messages_mark_read" ON public.messages FOR UPDATE TO authenticated USING (auth.uid() = recipient_id) WITH CHECK (auth.uid() = recipient_id);

CREATE TABLE public.ban_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.ban_requests TO authenticated;
GRANT ALL ON public.ban_requests TO service_role;
ALTER TABLE public.ban_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ban_requests_read" ON public.ban_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'owner') OR auth.uid() = requested_by);
CREATE POLICY "ban_requests_insert" ON public.ban_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = requested_by AND public.is_staff(auth.uid()));
CREATE POLICY "ban_requests_owner_update" ON public.ban_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'owner')) WITH CHECK (public.has_role(auth.uid(),'owner'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE base_name text;
BEGIN
  base_name := COALESCE(NULLIF(NEW.raw_user_meta_data->>'username',''), split_part(NEW.email,'@',1));
  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = base_name) THEN
    base_name := base_name || '_' || substr(NEW.id::text, 1, 4);
  END IF;
  INSERT INTO public.profiles (id, username) VALUES (NEW.id, base_name)
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE VIEW public.leaderboard
WITH (security_invoker = true) AS
SELECT p.id AS user_id, p.username, p.avatar_url,
  COALESCE(pl.places_count,0) AS places_count,
  COALESCE(ph.photos_count,0) AS photos_count,
  COALESCE(pl.places_count,0) * 10 + COALESCE(ph.photos_count,0) * 2 AS score
FROM public.profiles p
LEFT JOIN (SELECT author_id, count(*) AS places_count FROM public.places WHERE status='approved' GROUP BY author_id) pl ON pl.author_id = p.id
LEFT JOIN (SELECT pp.uploaded_by, count(*) AS photos_count FROM public.place_photos pp JOIN public.places s ON s.id = pp.place_id AND s.status='approved' GROUP BY pp.uploaded_by) ph ON ph.uploaded_by = p.id;
GRANT SELECT ON public.leaderboard TO anon, authenticated;

CREATE POLICY "urbex_read" ON storage.objects FOR SELECT USING (bucket_id = 'urbex');
CREATE POLICY "urbex_upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'urbex' AND owner = auth.uid());
CREATE POLICY "urbex_delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'urbex' AND (owner = auth.uid() OR public.is_staff(auth.uid())));