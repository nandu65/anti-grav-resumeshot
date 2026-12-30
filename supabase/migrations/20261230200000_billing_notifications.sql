-- Tells users about every change to their plan or subscription. It runs on the
-- profile itself, so it covers the Razorpay webhook, the hourly expiry and
-- admins, and a repeated webhook event changes nothing and says nothing.
CREATE OR REPLACE FUNCTION public.notify_billing_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  paid boolean := NEW.plan <> 'free';
  plan_name text := initcap(NEW.plan);
  old_name text := initcap(OLD.plan);
  until text := to_char(NEW.plan_ends_at AT TIME ZONE 'Asia/Kolkata', 'FMDD FMMonth YYYY');
  renews text := to_char(NEW.current_period_end AT TIME ZONE 'Asia/Kolkata', 'FMDD FMMonth YYYY');
  status_changed boolean := NEW.subscription_status IS DISTINCT FROM OLD.subscription_status;
  n_type text; n_title text; n_body text; n_severity text := 'info';
BEGIN
  IF status_changed AND NEW.subscription_status = 'refunded' THEN
    n_type := 'billing_refunded'; n_title := 'Your payment was refunded';
    n_body := 'You''re now on the ' || plan_name || ' plan.';
  ELSIF status_changed AND NEW.subscription_status = 'cancelled' THEN
    n_type := 'billing_cancelled'; n_title := 'Your subscription is cancelled';
    n_body := CASE WHEN paid AND until IS NOT NULL
      THEN 'You have ' || plan_name || ' until ' || until || '. You won''t be charged again.'
      ELSE 'You''re now on the Free plan. You won''t be charged again.' END;
  ELSIF status_changed AND NEW.subscription_status = 'paused' THEN
    n_type := 'billing_paused'; n_title := 'Your subscription is paused';
    n_body := CASE WHEN paid AND until IS NOT NULL
      THEN 'You have ' || plan_name || ' until ' || until || '. You won''t be charged while it''s paused.'
      ELSE 'You won''t be charged while it''s paused.' END;
  ELSIF COALESCE(NEW.payment_failed, false) AND NOT COALESCE(OLD.payment_failed, false) THEN
    n_type := 'billing_failed'; n_severity := 'warn'; n_title := 'Your renewal payment failed';
    n_body := 'Your autopay charge didn''t go through. ' || CASE WHEN paid AND until IS NOT NULL
      THEN 'You have ' || plan_name || ' until ' || until || ', then you''ll move to Free unless it''s paid.'
      ELSE 'Check your card or UPI autopay.' END;
  ELSIF paid AND NEW.subscription_status = 'active'
    AND NEW.current_period_end > COALESCE(OLD.current_period_end, '-infinity'::timestamptz) THEN
    n_type := 'billing_paid'; n_severity := 'success';
    n_title := CASE WHEN NEW.plan = OLD.plan THEN 'Payment successful: ' || plan_name || ' renewed'
      ELSE 'Payment successful: ' || plan_name || ' is on' END;
    n_body := 'Thanks for your payment! You have ' || CASE NEW.plan WHEN 'pro' THEN 50 ELSE 10 END
      || ' scans a month. Your plan runs until ' || renews || '.';
  ELSIF paid AND status_changed AND OLD.subscription_status = 'paused' AND NEW.subscription_status = 'active' THEN
    n_type := 'billing_resumed'; n_severity := 'success'; n_title := 'Your subscription is running again';
    n_body := 'Your ' || plan_name || ' plan carries on as normal.';
  ELSIF status_changed AND OLD.subscription_status = 'paused' AND NEW.subscription_status = 'active' THEN
    n_type := 'billing_resumed'; n_title := 'Your subscription is running again';
    n_body := 'Your paid plan comes back with the next payment.';
  ELSIF NEW.plan IS DISTINCT FROM OLD.plan AND NOT paid THEN
    n_type := 'billing_ended'; n_severity := 'warn'; n_title := 'Your ' || old_name || ' plan has ended';
    n_body := 'You''re now on the Free plan. You can subscribe again any time.';
  ELSIF NEW.plan IS DISTINCT FROM OLD.plan THEN
    n_type := 'billing_plan'; n_severity := 'success'; n_title := 'You''re now on ' || plan_name;
    n_body := 'You have ' || CASE NEW.plan WHEN 'pro' THEN 50 ELSE 10 END || ' scans a month.';
  ELSE
    RETURN NULL;
  END IF;

  INSERT INTO public.user_notifications (user_id, type, severity, title, body, cta_label, cta_url)
  VALUES (NEW.user_id, n_type, n_severity, n_title, n_body,
    CASE WHEN n_type IN ('billing_paid', 'billing_plan') THEN 'Go to dashboard' ELSE 'View plans' END,
    CASE WHEN n_type IN ('billing_paid', 'billing_plan') THEN '/dashboard' ELSE '/pricing' END);
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- A notification must never stop a plan from changing.
  RAISE WARNING 'billing notification failed: %', SQLERRM;
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS trg_notify_billing_change ON public.profiles;
CREATE TRIGGER trg_notify_billing_change
AFTER UPDATE OF plan, subscription_status, payment_failed, current_period_end ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.notify_billing_change();

-- Razorpay's messages about a checkout that never succeeded don't say who the
-- customer was, so the page reports it. The user can only pick from fixed texts,
-- for themselves, at most 10 an hour. Returns the notification, or NULL.
CREATE OR REPLACE FUNCTION public.record_checkout_outcome(_item text, _outcome text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  item_name text := CASE _item WHEN 'pro' THEN 'Pro' WHEN 'basic' THEN 'Basic' WHEN 'offer' THEN 'your offer' END;
  saved public.user_notifications;
BEGIN
  IF uid IS NULL OR item_name IS NULL OR _outcome IS NULL OR _outcome NOT IN ('failed', 'closed') THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('checkout_outcome'), hashtext(uid::text));
  IF (SELECT count(*) FROM public.user_notifications
       WHERE user_id = uid AND type LIKE 'billing_checkout_%' AND created_at > now() - interval '1 hour') >= 10 THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.user_notifications (user_id, type, severity, title, body, cta_label, cta_url)
  VALUES (uid, 'billing_checkout_' || _outcome,
    CASE _outcome WHEN 'failed' THEN 'warn' ELSE 'info' END,
    CASE _outcome WHEN 'failed' THEN 'Payment failed' ELSE 'Payment cancelled' END,
    CASE _outcome
      WHEN 'failed' THEN 'Your payment for ' || item_name || ' didn''t go through. If your bank shows a charge, it''s normally returned automatically.'
      ELSE 'You closed the payment window for ' || item_name || ' before paying.' END,
    'Try again', CASE _item WHEN 'offer' THEN '/dashboard' ELSE '/pricing' END)
  RETURNING * INTO saved;
  RETURN to_jsonb(saved) - 'user_id' - 'metadata';
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_billing_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_checkout_outcome(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_checkout_outcome(text, text) TO authenticated;

-- Subscriptions paused before notifications existed.
INSERT INTO public.user_notifications (user_id, type, title, body, cta_label, cta_url)
SELECT user_id, 'billing_paused', 'Your subscription is paused',
  'You have ' || initcap(plan) || ' until ' || to_char(plan_ends_at AT TIME ZONE 'Asia/Kolkata', 'FMDD FMMonth YYYY')
    || '. You won''t be charged while it''s paused.', 'View plans', '/pricing'
  FROM public.profiles
 WHERE subscription_status = 'paused' AND plan <> 'free' AND plan_ends_at IS NOT NULL;
