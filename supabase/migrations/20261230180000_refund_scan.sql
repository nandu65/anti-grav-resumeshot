-- Gives back one scan that produced no result. Bonus scans always go back to
-- the balance. A monthly scan only goes back if the monthly count hasn't been
-- reset since it was used, otherwise the user would gain an extra scan.
CREATE OR REPLACE FUNCTION public.refund_scan(_user_id uuid, _source text, _consumed_at timestamptz)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF _source = 'bonus' THEN
    UPDATE public.profiles SET bonus_scans = GREATEST(COALESCE(bonus_scans, 0), 0) + 1
     WHERE user_id = _user_id;
    RETURN FOUND;
  END IF;

  UPDATE public.profiles
     SET scans_used_month = CASE
           WHEN scan_period_start > _consumed_at THEN scans_used_month
           ELSE GREATEST(COALESCE(scans_used_month, 0) - 1, 0)
         END
   WHERE user_id = _user_id;
  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.refund_scan(uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_scan(uuid, text, timestamptz) TO service_role;
