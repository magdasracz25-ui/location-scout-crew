CREATE OR REPLACE FUNCTION public.guard_profile_ban_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.banned IS DISTINCT FROM OLD.banned OR
    NEW.ban_reason IS DISTINCT FROM OLD.ban_reason OR
    NEW.banned_until IS DISTINCT FROM OLD.banned_until) THEN
    RAISE EXCEPTION 'Not allowed to change ban fields';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_profile_ban_fields ON public.profiles;
CREATE TRIGGER guard_profile_ban_fields BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_ban_fields();

CREATE OR REPLACE FUNCTION public.guard_place_review_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_staff(auth.uid()) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending'; NEW.reviewed_by := NULL; NEW.reject_reason := NULL; NEW.views_count := 0;
    ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reject_reason IS DISTINCT FROM OLD.reject_reason OR NEW.views_count IS DISTINCT FROM OLD.views_count THEN
      RAISE EXCEPTION 'Not allowed to change review fields';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_place_review_fields ON public.places;
CREATE TRIGGER guard_place_review_fields BEFORE INSERT OR UPDATE ON public.places
FOR EACH ROW EXECUTE FUNCTION public.guard_place_review_fields();