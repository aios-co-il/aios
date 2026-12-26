-- Rows in automation_logs and profiles are inserted by the backend only: edge
-- functions with the service role, and handle_new_user (definer, postgres) for
-- a new account. The INSERT policies and grants now say so.

-- Only the service role inserts automation run logs.
ALTER POLICY "System can insert automation logs" ON public.automation_logs TO service_role;

-- Only the service role inserts profiles; users keep updating their own row.
ALTER POLICY "Service role can insert profiles" ON public.profiles TO service_role;

REVOKE INSERT ON public.automation_logs, public.profiles FROM PUBLIC, anon, authenticated;
