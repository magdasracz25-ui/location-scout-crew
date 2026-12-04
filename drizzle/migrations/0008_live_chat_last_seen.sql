ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
GRANT ALL ON public.push_subscriptions TO service_role;
GRANT ALL ON public.push_log TO service_role;
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;