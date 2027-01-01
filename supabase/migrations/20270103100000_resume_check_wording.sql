-- "Job checks" are called "resume checks" now. Only the words in the messages change.

CREATE OR REPLACE FUNCTION public.complete_order_payment(_order_id text, _payment_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  pay RECORD;
  has_payment boolean;
  target_offer uuid;
  coupon uuid;
  result jsonb;
  offer RECORD;
  prof RECORD;
  plan_until timestamptz;
  paid_until timestamptz;
  bought text;
BEGIN
  SELECT * INTO pay FROM public.payments WHERE order_id = _order_id FOR UPDATE;
  has_payment := FOUND;

  IF has_payment THEN
    target_offer := NULLIF(pay.notes->>'offer_id', '')::uuid;

    -- Paid and refunded payments keep their status.
    IF pay.status IN ('created', 'failed', 'signature_failed') THEN
      UPDATE public.payments
         SET status = 'paid', payment_id = _payment_id, error_desc = NULL
       WHERE id = pay.id;

      IF pay.coupon_code IS NOT NULL THEN
        UPDATE public.coupons SET used_count = COALESCE(used_count, 0) + 1
         WHERE code = pay.coupon_code RETURNING id INTO coupon;
        IF coupon IS NOT NULL THEN
          INSERT INTO public.coupon_redemptions (coupon_id, code, user_id, order_id, payment_id, discount_paise)
          VALUES (coupon, pay.coupon_code, pay.user_id, _order_id, _payment_id, COALESCE(pay.discount_paise, 0));
        END IF;
      END IF;
    END IF;

    IF pay.notes->>'product' = 'resume_pass' AND pay.user_id IS NOT NULL THEN
      INSERT INTO public.resume_passes (user_id, order_id) VALUES (pay.user_id, _order_id)
      ON CONFLICT (order_id) DO NOTHING;
      IF FOUND THEN
        UPDATE public.profiles SET bonus_scans = GREATEST(COALESCE(bonus_scans, 0), 0) + 3 WHERE user_id = pay.user_id;
        INSERT INTO public.user_notifications (user_id, type, severity, title, body, cta_label, cta_url)
        VALUES (pay.user_id, 'billing_resume_paid', 'success', 'Payment successful: one more resume',
          'Thanks for your payment! Download one resume as PDF as often as you like, with AI polish. We also added 3 resume checks. There is no autopay.',
          'Open the builder', '/tools/resume-builder');
      END IF;
      RETURN jsonb_build_object('known', true, 'fulfilled', false);
    END IF;

    IF pay.notes->>'product' IN ('pro_pack', 'max_pack') AND pay.user_id IS NOT NULL THEN
      IF pay.status <> 'refunded' THEN
        bought := CASE pay.notes->>'product' WHEN 'max_pack' THEN 'max' ELSE 'pro' END;
        INSERT INTO public.pro_packs (user_id, order_id, tier) VALUES (pay.user_id, _order_id, bought)
        ON CONFLICT (order_id) DO NOTHING;
        IF FOUND THEN
          SELECT * INTO prof FROM public.profiles WHERE user_id = pay.user_id FOR UPDATE;
          -- Time that is already paid for is kept. Pro costs about 3/5 of Max, so 5 days of Pro
          -- count as 3 days of Max.
          paid_until := GREATEST(now(), CASE WHEN prof.plan IN ('pro', 'max') THEN COALESCE(prof.plan_ends_at, prof.current_period_end) END);
          IF bought = 'max' AND prof.plan = 'pro' THEN
            plan_until := now() + interval '3 months' + (paid_until - now()) * 0.6;
          ELSIF bought = 'pro' AND prof.plan = 'max' THEN
            -- The checkout refuses this. If it is paid anyway, Max gets longer instead of ending.
            bought := 'max';
            plan_until := paid_until + interval '54 days';
          ELSE
            plan_until := paid_until + interval '3 months';
          END IF;
          UPDATE public.pro_packs SET ends_at = plan_until WHERE order_id = _order_id;
          UPDATE public.profiles
             SET plan = bought, subscription_status = 'prepaid', plan_ends_at = plan_until, current_period_end = plan_until,
                 payment_failed = false, pending_plan = NULL, razorpay_subscription_id = NULL, plan_price_paise = NULL,
                 scans_used_month = CASE WHEN prof.plan = bought AND prof.subscription_status = 'prepaid' THEN scans_used_month ELSE 0 END,
                 scan_period_start = CASE WHEN prof.plan = bought AND prof.subscription_status = 'prepaid' THEN scan_period_start ELSE now() END
           WHERE user_id = pay.user_id;
        END IF;
      END IF;
      RETURN jsonb_build_object('known', true, 'fulfilled', false);
    END IF;
  ELSE
    -- The payment row is saved on a best-effort basis, so fall back to the offer's own link.
    SELECT id INTO target_offer FROM public.custom_offers WHERE order_id = _order_id LIMIT 1;
  END IF;

  IF target_offer IS NULL THEN
    RETURN jsonb_build_object('known', has_payment, 'fulfilled', false);
  END IF;

  result := public.fulfil_custom_offer(target_offer, _order_id, _payment_id);
  SELECT * INTO offer FROM public.custom_offers WHERE id = target_offer;

  RETURN result || jsonb_build_object(
    'known', true,
    -- A second payment for an offer that another order already paid for.
    'duplicate', offer.payment_id IS DISTINCT FROM _payment_id,
    'offer', jsonb_build_object(
      'id', offer.id, 'user_id', offer.user_id, 'title', offer.title,
      'amount_paise', offer.amount_paise, 'scans', offer.scans
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_billing_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  paid boolean := NEW.plan <> 'free';
  plan_name text := initcap(NEW.plan);
  checks int := CASE NEW.plan WHEN 'max' THEN 100 WHEN 'pro' THEN 50 ELSE 10 END;
  old_name text := initcap(OLD.plan);
  until text := to_char(NEW.plan_ends_at AT TIME ZONE 'Asia/Kolkata', 'FMDD FMMonth YYYY');
  renews text := to_char(NEW.current_period_end AT TIME ZONE 'Asia/Kolkata', 'FMDD FMMonth YYYY');
  status_changed boolean := NEW.subscription_status IS DISTINCT FROM OLD.subscription_status;
  n_type text; n_title text; n_body text; n_severity text := 'info';
BEGIN
  IF status_changed AND NEW.subscription_status = 'refunded' THEN
    n_type := 'billing_refunded'; n_title := 'Your payment was refunded';
    n_body := 'You''re now on the ' || plan_name || ' plan.';
  ELSIF paid AND NEW.subscription_status = 'prepaid'
    AND NEW.plan_ends_at > COALESCE(CASE WHEN OLD.subscription_status = 'prepaid' THEN OLD.plan_ends_at END, '-infinity'::timestamptz) THEN
    n_type := 'billing_paid'; n_severity := 'success'; n_title := 'Payment successful: 3 months of ' || plan_name;
    n_body := 'Thanks for your payment! You have ' || plan_name || ' until ' || until || ', with ' || checks || ' resume checks a month. There is no autopay.';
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
    n_body := 'Thanks for your payment! You have ' || checks || ' resume checks a month. Your plan runs until ' || renews || '.';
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
    n_body := 'You have ' || checks || ' resume checks a month.';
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
