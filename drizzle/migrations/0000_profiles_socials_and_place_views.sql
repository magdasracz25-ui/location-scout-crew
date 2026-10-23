ALTER TABLE public.profiles
  ADD COLUMN tiktok text,
  ADD COLUMN discord text,
  ADD COLUMN telegram text,
  ADD COLUMN instagram text;

ALTER TABLE public.places
  ADD COLUMN views_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.increment_place_views(_place_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v integer;
  a uuid;
  t integer;
  b_id uuid;
BEGIN
  UPDATE public.places
  SET views_count = views_count + 1
  WHERE id = _place_id
  RETURNING views_count, author_id INTO v, a;

  IF v IS NULL THEN
    RETURN 0;
  END IF;

  FOREACH t IN ARRAY ARRAY[50, 100, 500, 1000] LOOP
    IF v = t THEN
      SELECT id INTO b_id FROM public.badges WHERE name = t || ' wyświetleń';
      IF b_id IS NOT NULL THEN
        INSERT INTO public.user_badges (user_id, badge_id, awarded_by)
        VALUES (a, b_id, a)
        ON CONFLICT (user_id, badge_id) DO NOTHING;
      END IF;
    END IF;
  END LOOP;

  RETURN v;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_place_views(uuid) TO anon, authenticated;