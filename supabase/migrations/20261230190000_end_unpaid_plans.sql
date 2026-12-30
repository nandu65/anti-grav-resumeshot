-- A paid plan whose subscription is paused, cancelled or failing to renew keeps
-- working until plan_ends_at, then becomes free. NULL means no end is due.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plan_ends_at timestamptz;

-- Free plans and active subscriptions never have an end date, whoever sets them
-- (the Razorpay webhook or an admin).
CREATE OR REPLACE FUNCTION public.clear_plan_end()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.plan = 'free' OR NEW.subscription_status = 'active' THEN
    NEW.plan_ends_at := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_clear_plan_end ON public.profiles;
CREATE TRIGGER trg_clear_plan_end BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.clear_plan_end();

-- Moves plans past their end date to free: one user's, or everyone's.
CREATE OR REPLACE FUNCTION public.expire_ended_plans(_user_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  ended int;
BEGIN
  UPDATE public.profiles
     SET plan = 'free', pending_plan = NULL
   WHERE plan <> 'free' AND plan_ends_at <= now()
     AND (_user_id IS NULL OR user_id = _user_id);
  GET DIAGNOSTICS ended = ROW_COUNT;
  RETURN ended;
END;
$function$;

-- Same as before, except that a plan past its end date is ended first.
CREATE OR REPLACE FUNCTION public.consume_scan(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  prof RECORD;
  limit_for_plan int;
  current_month_start timestamptz := date_trunc('month', now());
  used int;
  bonus int;
  scan_source text;
BEGIN
  PERFORM public.expire_ended_plans(_user_id);
  SELECT * INTO prof FROM public.profiles WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'no_profile');
  END IF;

  IF prof.scan_period_start IS NULL OR prof.scan_period_start < current_month_start THEN
    UPDATE public.profiles
       SET scans_used_month = 0,
           scan_period_start = current_month_start
     WHERE user_id = _user_id;
    used := 0;
  ELSE
    used := COALESCE(prof.scans_used_month, 0);
  END IF;

  limit_for_plan := CASE prof.plan WHEN 'pro' THEN 50 WHEN 'basic' THEN 10 ELSE 1 END;
  bonus := GREATEST(COALESCE(prof.bonus_scans, 0), 0);

  IF used < limit_for_plan THEN
    used := used + 1;
    scan_source := 'monthly';
    UPDATE public.profiles SET scans_used_month = used WHERE user_id = _user_id;
  ELSIF bonus > 0 THEN
    bonus := bonus - 1;
    scan_source := 'bonus';
    UPDATE public.profiles SET bonus_scans = bonus WHERE user_id = _user_id;
  ELSE
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'limit_reached',
      'plan', prof.plan,
      'used', used,
      'limit', limit_for_plan,
      'bonus_left', 0
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'plan', prof.plan,
    'used', used,
    'limit', limit_for_plan,
    'source', scan_source,
    'bonus_left', bonus
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.expire_ended_plans(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_scan(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_ended_plans(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_scan(uuid) TO service_role;

-- Until now a pause was saved as "halted" with a failed payment. The only such
-- account when this was written is a paused one.
UPDATE public.profiles
   SET subscription_status = 'paused', payment_failed = false,
       plan_ends_at = COALESCE(current_period_end, now())
 WHERE subscription_status = 'halted' AND plan <> 'free';

-- Hourly check
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('expire-ended-plans', '7 * * * *', 'SELECT public.expire_ended_plans()');
