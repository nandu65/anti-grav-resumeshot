-- Max: Word files, 10 names and bigger monthly limits. Word leaves Pro and the one-time resume for new
-- buyers, and free accounts can track 20 jobs.

CREATE OR REPLACE FUNCTION public.validate_profile_plan()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.plan NOT IN ('free', 'basic', 'pro', 'max') THEN
    RAISE EXCEPTION 'Invalid plan: %', NEW.plan;
  END IF;
  RETURN NEW;
END;
$$;

UPDATE public.feature_flags SET plans = array_append(plans, 'max') WHERE 'pro' = ANY(plans) AND NOT 'max' = ANY(plans);

ALTER TABLE public.pro_packs ADD COLUMN IF NOT EXISTS tier text NOT NULL DEFAULT 'pro';

-- Resumes bought so far were sold with Word. New ones are PDF.
ALTER TABLE public.resume_passes ADD COLUMN IF NOT EXISTS with_word boolean NOT NULL DEFAULT true;
ALTER TABLE public.resume_passes ALTER COLUMN with_word SET DEFAULT false;

-- People who bought Pro with Word keep it for the time they have paid for.
DO $$
BEGIN
  IF to_regclass('public.pro_keeps_word') IS NULL THEN
    CREATE TABLE public.pro_keeps_word (
      user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      until timestamptz NOT NULL
    );
    INSERT INTO public.pro_keeps_word (user_id, until)
    SELECT user_id, COALESCE(plan_ends_at, current_period_end, now() + interval '30 days')
      FROM public.profiles WHERE plan = 'pro';
  END IF;
END $$;
ALTER TABLE public.pro_keeps_word ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pro_keeps_word FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pro_keeps_word TO service_role;

-- Same as before, with 20 jobs instead of 5.
CREATE OR REPLACE FUNCTION public.limit_free_applications()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE user_id = NEW.user_id AND plan <> 'free'
              AND (plan_ends_at IS NULL OR plan_ends_at > now())) THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('free_applications'), hashtext(NEW.user_id::text));
  IF (SELECT count(*) FROM public.job_applications WHERE user_id = NEW.user_id) >= 20 THEN
    RAISE EXCEPTION 'You can track 20 jobs for free. Pro tracks as many as you like.' USING HINT = 'tracker_limit';
  END IF;
  RETURN NEW;
END;
$function$;

-- Same as before, plus Max, and Word only where the plan or the paid resume includes it.
CREATE OR REPLACE FUNCTION public.use_resume(
  _user_id uuid, _kind text, _format text, _name text,
  _device text, _fingerprint text, _network text, _commit boolean
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  salt text;
  mail text;
  user_plan text;
  key text;
  mail_h text; dev_h text; fp_h text; net_h text;
  max_free int := CASE WHEN _kind IN ('polish', 'recruiter') THEN 1 ELSE public.free_resume_limit() END;
  used int; own int;
  free_left int;
  found_id uuid;
  info jsonb;
  max_names int;
  plan_word boolean;
  names_used int;
  next_name_at timestamptz;
  out_of_names boolean := false;
BEGIN
  IF _kind NOT IN ('download', 'polish', 'recruiter') THEN RAISE EXCEPTION 'unknown kind'; END IF;
  -- One at a time, so two quick clicks or two tabs can't share the last free one.
  IF _commit THEN PERFORM pg_advisory_xact_lock(hashtext('use_resume')); END IF;

  PERFORM public.expire_ended_plans(_user_id);
  SELECT plan INTO user_plan FROM public.profiles WHERE user_id = _user_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('allowed', false, 'reason', 'no_profile'); END IF;
  max_names := CASE user_plan WHEN 'max' THEN 10 ELSE 3 END;
  plan_word := user_plan IN ('max', 'basic') OR (user_plan = 'pro'
    AND EXISTS (SELECT 1 FROM public.pro_keeps_word WHERE user_id = _user_id AND until > now()));

  SELECT value #>> '{}' INTO salt FROM public.app_settings WHERE app_settings.key = 'hash_salt';
  key := regexp_replace(lower(COALESCE(_name, '')), '[[:space:][:punct:]]+', '', 'g');
  IF key = '' THEN RETURN jsonb_build_object('allowed', false, 'reason', 'no_name'); END IF;
  key := encode(sha256(convert_to(salt || 'name' || key, 'UTF8')), 'hex');

  -- jo.hn+cv@gmail.com and john@gmail.com are the same mailbox.
  SELECT lower(email) INTO mail FROM auth.users WHERE id = _user_id;
  mail := regexp_replace(mail, '\+[^@]*@', '@');
  IF mail ~ '@(gmail|googlemail)\.com$' THEN mail := replace(split_part(mail, '@', 1), '.', '') || '@gmail.com'; END IF;
  mail_h := encode(sha256(convert_to(salt || 'mail' || NULLIF(mail, ''), 'UTF8')), 'hex');
  dev_h := encode(sha256(convert_to(salt || 'device' || NULLIF(_device, ''), 'UTF8')), 'hex');
  fp_h := encode(sha256(convert_to(salt || 'look' || NULLIF(_fingerprint, ''), 'UTF8')), 'hex');
  net_h := encode(sha256(convert_to(salt || 'net' || NULLIF(_network, ''), 'UTF8')), 'hex');

  -- The same browser counts always. Without its mark, the device must look the
  -- same AND share the connection within 3 days: either alone matches strangers.
  SELECT count(*), count(*) FILTER (WHERE user_id = _user_id OR email_hash = mail_h) INTO used, own
    FROM public.resume_free_uses
   WHERE kind = _kind
     AND (user_id = _user_id OR email_hash = mail_h OR device_hash = dev_h
       OR (fingerprint_hash = fp_h AND network_hash = net_h AND created_at > now() - interval '3 days'));
  free_left := GREATEST(max_free - used, 0);
  info := jsonb_build_object('plan', user_plan, 'free_left', free_left, 'free_limit', max_free,
    'word', plan_word OR EXISTS (SELECT 1 FROM public.valid_resume_passes(_user_id)
                                  WHERE with_word AND (resume_key = key OR resume_key IS NULL)));

  IF user_plan IN ('pro', 'max') AND (_format <> 'docx' OR plan_word) AND EXISTS (SELECT 1 FROM public.pro_no_limits WHERE user_id = _user_id AND until > now()) THEN
    RETURN info || jsonb_build_object('allowed', true, 'source', 'plan', 'no_limits', true);
  END IF;
  -- Only a Pro or Max download takes one of the names. AI polish has its own monthly count.
  IF (user_plan IN ('pro', 'max') AND _kind <> 'download') OR (user_plan NOT IN ('free', 'pro', 'max') AND _kind <> 'polish') THEN
    RETURN info || jsonb_build_object('allowed', true, 'source', 'plan');
  END IF;

  SELECT id INTO found_id FROM public.valid_resume_passes(_user_id)
   WHERE resume_key = key AND (_format <> 'docx' OR plan_word OR with_word) LIMIT 1;
  IF found_id IS NOT NULL THEN
    IF _commit THEN UPDATE public.resume_passes SET last_used_at = now() WHERE id = found_id; END IF;
    RETURN info || jsonb_build_object('allowed', true, 'source', 'pass');
  END IF;

  IF user_plan IN ('pro', 'max') AND (_format <> 'docx' OR plan_word) THEN
    SELECT count(*), min(taken_at) + interval '30 days' INTO names_used, next_name_at
      FROM public.pro_names WHERE user_id = _user_id AND taken_at > now() - interval '30 days';
    info := info || jsonb_build_object('names_limit', max_names, 'names_left', GREATEST(max_names - names_used, 0));
    IF EXISTS (SELECT 1 FROM public.pro_names
                WHERE user_id = _user_id AND resume_key = key AND taken_at > now() - interval '30 days') THEN
      RETURN info || jsonb_build_object('allowed', true, 'source', 'plan');
    END IF;
    IF names_used < max_names THEN
      IF _commit THEN
        INSERT INTO public.pro_names (user_id, resume_key) VALUES (_user_id, key)
        ON CONFLICT (user_id, resume_key) DO UPDATE SET taken_at = now();
        info := info || jsonb_build_object('names_left', max_names - names_used - 1);
      END IF;
      RETURN info || jsonb_build_object('allowed', true, 'source', 'plan', 'new_name', true);
    END IF;
    out_of_names := true;
  END IF;

  IF (_kind = 'download' AND _format = 'pdf') OR _kind = 'recruiter' THEN
    SELECT id INTO found_id FROM public.resume_free_uses
     WHERE user_id = _user_id AND kind = _kind AND resume_key = key
       AND created_at > now() - interval '24 hours' LIMIT 1;
    IF found_id IS NOT NULL THEN
      IF _commit THEN UPDATE public.resume_free_uses SET last_used_at = now() WHERE id = found_id; END IF;
      RETURN info || jsonb_build_object('allowed', true, 'source', 'again');
    END IF;
  END IF;

  SELECT id INTO found_id FROM public.valid_resume_passes(_user_id)
   WHERE resume_key IS NULL AND (_format <> 'docx' OR plan_word OR with_word) ORDER BY created_at LIMIT 1;
  IF found_id IS NOT NULL THEN
    -- Only a download settles which resume the pass is for.
    IF _commit AND _kind = 'download' THEN
      UPDATE public.resume_passes SET resume_key = key, last_used_at = now() WHERE id = found_id;
    END IF;
    RETURN info || jsonb_build_object('allowed', true, 'source', 'new_pass');
  END IF;

  IF out_of_names THEN
    RETURN info || jsonb_build_object('allowed', false, 'reason', 'names', 'next_at', next_name_at);
  END IF;

  IF _kind = 'download' AND _format = 'docx' THEN
    RETURN info || jsonb_build_object('allowed', false, 'reason', 'word');
  END IF;

  IF _kind = 'download' AND _format <> 'pdf' THEN
    RETURN info || jsonb_build_object('allowed', false, 'reason', 'format');
  END IF;

  IF free_left = 0 THEN
    IF _kind = 'download' THEN
      INSERT INTO public.resume_limit_hits (user_id) VALUES (_user_id) ON CONFLICT DO NOTHING;
    END IF;
    RETURN info || jsonb_build_object('allowed', false, 'reason', 'limit',
      'counted_by', CASE WHEN own >= max_free THEN 'account' ELSE 'device' END);
  END IF;

  IF _commit THEN
    INSERT INTO public.resume_free_uses (user_id, kind, resume_key, email_hash, device_hash, fingerprint_hash, network_hash)
    VALUES (_user_id, _kind, key, mail_h, dev_h, fp_h, net_h) RETURNING id INTO found_id;
    -- The looks-alike check only needs a few days, so older details are dropped.
    UPDATE public.resume_free_uses SET fingerprint_hash = NULL, network_hash = NULL
     WHERE created_at < now() - interval '30 days' AND (fingerprint_hash IS NOT NULL OR network_hash IS NOT NULL);
    info := info || jsonb_build_object('free_left', free_left - 1, 'use_id', found_id);
  END IF;
  RETURN info || jsonb_build_object('allowed', true, 'source', 'free');
END;
$function$;

-- Same as before, plus 3 months of Max.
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
          'Thanks for your payment! Download one resume as PDF as often as you like, with AI polish. We also added 3 job checks. There is no autopay.',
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

-- Same as before, plus Max.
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
  renews_by_payment boolean;
  used int;
  bonus int;
  scan_source text;
BEGIN
  PERFORM public.expire_ended_plans(_user_id);
  SELECT * INTO prof FROM public.profiles WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'no_profile');
  END IF;

  -- The 35 days cover plans given by an admin, which have no payments.
  renews_by_payment := COALESCE(prof.plan <> 'free' AND prof.razorpay_subscription_id IS NOT NULL
    AND prof.current_period_end > now() AND prof.scan_period_start > now() - interval '35 days', false);

  IF prof.plan <> 'free' AND prof.subscription_status = 'prepaid' THEN
    -- Paid months ahead: a new set of checks every 30 days, not on the 1st as well.
    IF prof.scan_period_start < now() - interval '30 days' THEN
      UPDATE public.profiles SET scans_used_month = 0, scan_period_start = now() WHERE user_id = _user_id;
      used := 0;
    ELSE
      used := COALESCE(prof.scans_used_month, 0);
    END IF;
  ELSIF prof.scan_period_start IS NULL OR (prof.scan_period_start < current_month_start AND NOT renews_by_payment) THEN
    UPDATE public.profiles
       SET scans_used_month = 0,
           scan_period_start = current_month_start
     WHERE user_id = _user_id;
    used := 0;
  ELSE
    used := COALESCE(prof.scans_used_month, 0);
  END IF;

  limit_for_plan := CASE prof.plan WHEN 'max' THEN 100 WHEN 'pro' THEN 50 WHEN 'basic' THEN 10 ELSE 1 END;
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

-- Same as before, plus Max.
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
    n_body := 'Thanks for your payment! You have ' || plan_name || ' until ' || until || ', with ' || checks || ' job checks a month. There is no autopay.';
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
    n_body := 'Thanks for your payment! You have ' || checks || ' job checks a month. Your plan runs until ' || renews || '.';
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
    n_body := 'You have ' || checks || ' job checks a month.';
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

-- Same as before, plus Max.
CREATE OR REPLACE FUNCTION public.record_checkout_outcome(_item text, _outcome text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  item_name text := CASE _item WHEN 'pro' THEN 'Pro' WHEN 'max' THEN 'Max' WHEN 'basic' THEN 'Basic' WHEN 'offer' THEN 'your offer' WHEN 'resume' THEN 'your resume' WHEN 'pack' THEN '3 months of Pro' WHEN 'max_pack' THEN '3 months of Max' END;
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
    'Try again', CASE _item WHEN 'offer' THEN '/dashboard' WHEN 'resume' THEN '/tools/resume-builder' ELSE '/pricing' END)
  RETURNING * INTO saved;
  RETURN to_jsonb(saved) - 'user_id' - 'metadata';
END;
$function$;
