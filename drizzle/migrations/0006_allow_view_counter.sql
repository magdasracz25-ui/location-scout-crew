CREATE OR REPLACE FUNCTION public.guard_place_review_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_staff(auth.uid()) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending'; NEW.reviewed_by := NULL; NEW.reject_reason := NULL;
    ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reject_reason IS DISTINCT FROM OLD.reject_reason THEN
      RAISE EXCEPTION 'Not allowed to change review fields';
    END IF;
  END IF;
  RETURN NEW;
END $$;