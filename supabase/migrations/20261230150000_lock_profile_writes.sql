-- Users could update every column of their own profile row, including plan,
-- scans_used_month, subscription_status and razorpay_subscription_id.
-- The app never writes profiles from the browser: rows are created by the
-- handle_new_user trigger and changed only by service-role edge functions and
-- SECURITY DEFINER functions, so browser roles need read access only.
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.profiles FROM PUBLIC, anon, authenticated;
