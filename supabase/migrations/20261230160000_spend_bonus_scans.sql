-- Bonus scans (admin grants, paid offers, referrals) are a balance that is
-- spent once the monthly plan scans run out. It carries over between months.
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

-- Adds to or removes from the balance in one locked step, never below zero.
-- Returns NULL when the user has no profile.
CREATE OR REPLACE FUNCTION public.adjust_bonus_scans(_user_id uuid, _delta int)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  before_count int;
  after_count int;
BEGIN
  SELECT GREATEST(COALESCE(bonus_scans, 0), 0) INTO before_count
    FROM public.profiles WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  after_count := GREATEST(before_count + _delta, 0);
  UPDATE public.profiles SET bonus_scans = after_count WHERE user_id = _user_id;
  RETURN jsonb_build_object('before', before_count, 'after', after_count);
END;
$function$;

-- Marks an offer paid and credits its scans together, exactly once. An offer
-- cancelled or expired while the customer was paying is still honoured.
CREATE OR REPLACE FUNCTION public.fulfil_custom_offer(_offer_id uuid, _order_id text, _payment_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  offer RECORD;
  balance jsonb;
BEGIN
  UPDATE public.custom_offers
     SET status = 'paid', order_id = _order_id, payment_id = _payment_id, paid_at = now()
   WHERE id = _offer_id AND status IN ('pending', 'expired', 'cancelled')
  RETURNING * INTO offer;
  IF NOT FOUND THEN RETURN jsonb_build_object('fulfilled', false); END IF;

  balance := public.adjust_bonus_scans(offer.user_id, offer.scans);
  IF balance IS NULL THEN RAISE EXCEPTION 'No profile for offer %', _offer_id; END IF;
  RETURN jsonb_build_object('fulfilled', true, 'bonus_scans', (balance->>'after')::int);
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_scan(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.adjust_bonus_scans(uuid, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fulfil_custom_offer(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_scan(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.adjust_bonus_scans(uuid, int) TO service_role;
GRANT EXECUTE ON FUNCTION public.fulfil_custom_offer(uuid, text, text) TO service_role;
