ALTER TABLE public.places ADD COLUMN IF NOT EXISTS province text;
ALTER TABLE public.places ADD COLUMN IF NOT EXISTS place_type text;
CREATE TABLE public.support_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 author_id uuid NOT NULL,
 kind text NOT NULL DEFAULT 'bug' CHECK (kind IN ('bug','question')),
 subject text NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 120),
 body text NOT NULL CHECK (char_length(body) BETWEEN 3 AND 4000),
 page_path text,
 status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
 response text NOT NULL DEFAULT '' CHECK (char_length(response) <= 4000),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.support_reports TO authenticated;
GRANT ALL ON public.support_reports TO service_role;
ALTER TABLE public.support_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY reports_read ON public.support_reports FOR SELECT TO authenticated USING (author_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY reports_insert ON public.support_reports FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid() AND status = 'open' AND response = '' AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND banned AND (banned_until IS NULL OR banned_until > now())));
CREATE POLICY reports_staff_update ON public.support_reports FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
DROP POLICY IF EXISTS photos_insert ON public.place_photos;
CREATE POLICY photos_insert ON public.place_photos FOR INSERT TO authenticated WITH CHECK (
 uploaded_by = auth.uid() AND split_part(path, '/', 1) = auth.uid()::text AND split_part(path, '/', 2) = place_id::text
 AND EXISTS (SELECT 1 FROM public.places p WHERE p.id = place_id AND (p.status = 'approved' OR (p.author_id = auth.uid() AND p.status = 'pending')))
 AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND banned AND (banned_until IS NULL OR banned_until > now()))
);