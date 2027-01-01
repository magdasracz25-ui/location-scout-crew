CREATE TABLE public.owner_bootstrap (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 first_user_id uuid NOT NULL,
 claimed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.owner_bootstrap ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.owner_bootstrap FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.owner_bootstrap TO service_role;
INSERT INTO public.owner_bootstrap(singleton, first_user_id, claimed_at)
 SELECT true, id, created_at FROM auth.users ORDER BY created_at, id LIMIT 1;
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE base_name text; claimed boolean := false;
BEGIN
  base_name := left(COALESCE(NULLIF(NEW.raw_user_meta_data->>'username',''), NULLIF(NEW.raw_user_meta_data->>'full_name',''), NULLIF(split_part(NEW.email,'@',1),''), 'Eksplorator'), 21);
  IF lower(base_name) IN ('owner','admin','administrator') OR EXISTS (SELECT 1 FROM public.profiles WHERE username = base_name) THEN
    base_name := base_name || '_' || substr(NEW.id::text,1,8);
  END IF;
  INSERT INTO public.profiles (id,username) VALUES (NEW.id,base_name) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.owner_bootstrap(singleton, first_user_id) VALUES (true, NEW.id)
    ON CONFLICT (singleton) DO NOTHING RETURNING true INTO claimed;
  INSERT INTO public.user_roles (user_id,role)
    VALUES (NEW.id, CASE WHEN COALESCE(claimed, false) THEN 'owner'::public.app_role ELSE 'user'::public.app_role END)
    ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
COMMENT ON TABLE public.owner_bootstrap IS 'One-time first-account owner claim. Intentionally no user foreign key: deleting the first account must never reopen ownership to public registration.';