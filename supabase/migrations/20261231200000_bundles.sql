-- New bundles: 3 months of Pro paid once, 3 job checks with the one-time resume,
-- one free recruiter view and 5 free tracked jobs.

-- What a subscriber pays each month, so an earlier price stays visible and counted.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plan_price_paise integer;
UPDATE public.profiles SET plan_price_paise = CASE plan WHEN 'pro' THEN 9900 ELSE 4900 END
 WHERE plan_price_paise IS NULL AND plan <> 'free' AND razorpay_subscription_id IS NOT NULL;

-- One row per paid order, so a payment reported twice adds 3 months once.
CREATE TABLE IF NOT EXISTS public.pro_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id text NOT NULL UNIQUE,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pro_packs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pro_packs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pro_packs TO service_role;

ALTER TABLE public.resume_free_uses DROP CONSTRAINT IF EXISTS resume_free_uses_kind_check;
ALTER TABLE public.resume_free_uses ADD CONSTRAINT resume_free_uses_kind_check CHECK (kind IN ('download', 'polish', 'recruiter'));

-- Free accounts keep up to 5 jobs in the tracker. Jobs already there are never touched.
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
  IF (SELECT count(*) FROM public.job_applications WHERE user_id = NEW.user_id) >= 5 THEN
    RAISE EXCEPTION 'You can track 5 jobs for free. Pro tracks as many as you like.' USING HINT = 'tracker_limit';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.limit_free_applications() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_limit_free_applications ON public.job_applications;
CREATE TRIGGER trg_limit_free_applications BEFORE INSERT ON public.job_applications
FOR EACH ROW EXECUTE FUNCTION public.limit_free_applications();

-- Same as before, plus the recruiter view: one free try, repeatable for 24 hours.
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
BEGIN
  IF _kind NOT IN ('download', 'polish', 'recruiter') THEN RAISE EXCEPTION 'unknown kind'; END IF;
  -- One at a time, so two quick clicks or two tabs can't share the last free one.
  IF _commit THEN PERFORM pg_advisory_xact_lock(hashtext('use_resume')); END IF;

  PERFORM public.expire_ended_plans(_user_id);
  SELECT plan INTO user_plan FROM public.profiles WHERE user_id = _user_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('allowed', false, 'reason', 'no_profile'); END IF;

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
  info := jsonb_build_object('plan', user_plan, 'free_left', free_left, 'free_limit', max_free);

  IF user_plan = 'pro' OR (user_plan <> 'free' AND _kind <> 'polish') THEN
    RETURN info || jsonb_build_object('allowed', true, 'source', 'plan');
  END IF;

  SELECT id INTO found_id FROM public.valid_resume_passes(_user_id) WHERE resume_key = key LIMIT 1;
  IF found_id IS NOT NULL THEN
    IF _commit THEN UPDATE public.resume_passes SET last_used_at = now() WHERE id = found_id; END IF;
    RETURN info || jsonb_build_object('allowed', true, 'source', 'pass');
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

  SELECT id INTO found_id FROM public.valid_resume_passes(_user_id) WHERE resume_key IS NULL ORDER BY created_at LIMIT 1;
  IF found_id IS NOT NULL THEN
    -- Only a download settles which resume the pass is for.
    IF _commit AND _kind = 'download' THEN
      UPDATE public.resume_passes SET resume_key = key, last_used_at = now() WHERE id = found_id;
    END IF;
    RETURN info || jsonb_build_object('allowed', true, 'source', 'new_pass');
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

-- Same as before, except: ₹49 adds 3 job checks, and a paid pack adds 3 months of Pro.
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
  pro_until timestamptz;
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
          'Thanks for your payment! Download one resume as PDF or Word as often as you like, with AI polish. We also added 3 job checks. There is no autopay.',
          'Open the builder', '/tools/resume-builder');
      END IF;
      RETURN jsonb_build_object('known', true, 'fulfilled', false);
    END IF;

    IF pay.notes->>'product' = 'pro_pack' AND pay.user_id IS NOT NULL THEN
      IF pay.status <> 'refunded' THEN
        INSERT INTO public.pro_packs (user_id, order_id) VALUES (pay.user_id, _order_id)
        ON CONFLICT (order_id) DO NOTHING;
        IF FOUND THEN
          SELECT * INTO prof FROM public.profiles WHERE user_id = pay.user_id FOR UPDATE;
          -- Pro time that is already paid for is kept: the 3 months start after it.
          pro_until := GREATEST(now(), CASE WHEN prof.plan = 'pro' THEN COALESCE(prof.plan_ends_at, prof.current_period_end) END) + interval '3 months';
          UPDATE public.pro_packs SET ends_at = pro_until WHERE order_id = _order_id;
          UPDATE public.profiles
             SET plan = 'pro', subscription_status = 'prepaid', plan_ends_at = pro_until, current_period_end = pro_until,
                 payment_failed = false, pending_plan = NULL, razorpay_subscription_id = NULL, plan_price_paise = NULL,
                 scans_used_month = CASE WHEN prof.plan = 'pro' AND prof.subscription_status = 'prepaid' THEN scans_used_month ELSE 0 END,
                 scan_period_start = CASE WHEN prof.plan = 'pro' AND prof.subscription_status = 'prepaid' THEN scan_period_start ELSE now() END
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

-- Same as before, plus prepaid Pro.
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

-- Same as before, plus a message for prepaid Pro.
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
  ELSIF paid AND NEW.subscription_status = 'prepaid'
    AND NEW.plan_ends_at > COALESCE(CASE WHEN OLD.subscription_status = 'prepaid' THEN OLD.plan_ends_at END, '-infinity'::timestamptz) THEN
    n_type := 'billing_paid'; n_severity := 'success'; n_title := 'Payment successful: 3 months of Pro';
    n_body := 'Thanks for your payment! You have Pro until ' || until || ', with 50 job checks a month. There is no autopay.';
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

-- Same as before, plus the 3-month pack.
CREATE OR REPLACE FUNCTION public.record_checkout_outcome(_item text, _outcome text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  item_name text := CASE _item WHEN 'pro' THEN 'Pro' WHEN 'basic' THEN 'Basic' WHEN 'offer' THEN 'your offer' WHEN 'resume' THEN 'your resume' WHEN 'pack' THEN '3 months of Pro' END;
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

CREATE OR REPLACE FUNCTION public.resume_limit_stats()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'limit', public.free_resume_limit(),
    'used_free', (SELECT count(DISTINCT COALESCE(email_hash, id::text)) FROM public.resume_free_uses WHERE kind = 'download'),
    'wanted_more', (SELECT count(*) FROM public.resume_limit_hits),
    'then_paid', (SELECT count(*) FROM public.resume_limit_hits h WHERE
        EXISTS (SELECT 1 FROM public.resume_passes p WHERE p.user_id = h.user_id AND p.created_at >= h.first_at)
        OR EXISTS (SELECT 1 FROM public.profiles r WHERE r.user_id = h.user_id AND r.plan <> 'free')),
    'passes_sold', (SELECT count(*) FROM public.resume_passes),
    'packs_sold', (SELECT count(*) FROM public.pro_packs))
$$;
