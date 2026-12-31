-- Resume downloads: a few free ones per person and device, then one-time passes
-- (one resume each) or Pro. Everything is decided here, not in the browser.

-- Settings only the server reads. The salt makes the stored device details
-- useless outside this database.
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.app_settings TO service_role;
INSERT INTO public.app_settings (key, value) VALUES
  ('free_resumes', '2'),
  ('hash_salt', to_jsonb(gen_random_uuid()::text || gen_random_uuid()::text))
ON CONFLICT (key) DO NOTHING;

-- Free downloads and free AI polishes. Rows outlive the account, so deleting it
-- and signing up again doesn't start over. Names, emails and devices are hashed.
CREATE TABLE IF NOT EXISTS public.resume_free_uses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('download', 'polish')),
  resume_key text NOT NULL,
  email_hash text,
  device_hash text,
  fingerprint_hash text,
  network_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_resume_free_uses_user ON public.resume_free_uses (user_id);
CREATE INDEX IF NOT EXISTS idx_resume_free_uses_email ON public.resume_free_uses (email_hash);
CREATE INDEX IF NOT EXISTS idx_resume_free_uses_device ON public.resume_free_uses (device_hash);
CREATE INDEX IF NOT EXISTS idx_resume_free_uses_fingerprint ON public.resume_free_uses (fingerprint_hash, network_hash);

-- One paid resume each. It belongs to the first name it is used for.
CREATE TABLE IF NOT EXISTS public.resume_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id text NOT NULL UNIQUE,
  resume_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_resume_passes_user ON public.resume_passes (user_id);

-- Who asked for one more resume than the free ones, for the admin panel.
CREATE TABLE IF NOT EXISTS public.resume_limit_hits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['resume_free_uses', 'resume_passes', 'resume_limit_hits'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.free_resume_limit()
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT COALESCE((SELECT (value #>> '{}')::int FROM public.app_settings WHERE key = 'free_resumes'), 2) $$;

-- Passes that were paid for and not refunded.
CREATE OR REPLACE FUNCTION public.valid_resume_passes(_user_id uuid)
RETURNS SETOF public.resume_passes
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT p.* FROM public.resume_passes p
   WHERE p.user_id = _user_id
     AND NOT EXISTS (SELECT 1 FROM public.payments m WHERE m.order_id = p.order_id AND m.status = 'refunded')
$$;

-- Decides whether a person may download (or AI-polish) this resume, and counts
-- it when _commit is true. "source" says what covers it: plan, pass, again (the
-- same free resume within 24 hours), new_pass (an unused pass) or free.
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
  max_free int := CASE WHEN _kind = 'polish' THEN 1 ELSE public.free_resume_limit() END;
  used int; own int;
  free_left int;
  found_id uuid;
  info jsonb;
BEGIN
  IF _kind NOT IN ('download', 'polish') THEN RAISE EXCEPTION 'unknown kind'; END IF;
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

  IF user_plan = 'pro' OR (user_plan <> 'free' AND _kind = 'download') THEN
    RETURN info || jsonb_build_object('allowed', true, 'source', 'plan');
  END IF;

  SELECT id INTO found_id FROM public.valid_resume_passes(_user_id) WHERE resume_key = key LIMIT 1;
  IF found_id IS NOT NULL THEN
    IF _commit THEN UPDATE public.resume_passes SET last_used_at = now() WHERE id = found_id; END IF;
    RETURN info || jsonb_build_object('allowed', true, 'source', 'pass');
  END IF;

  IF _kind = 'download' AND _format = 'pdf' THEN
    SELECT id INTO found_id FROM public.resume_free_uses
     WHERE user_id = _user_id AND kind = 'download' AND resume_key = key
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

-- Gives a free use back when the person got nothing for it.
CREATE OR REPLACE FUNCTION public.undo_free_use(_use_id uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $$ DELETE FROM public.resume_free_uses WHERE id = _use_id $$;

-- For the signed-in person: did they buy a resume (it opens the full check results)?
CREATE OR REPLACE FUNCTION public.has_resume_pass()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.valid_resume_passes(auth.uid())) $$;

-- The PDF maker asks this: was a download just allowed for the signed-in person?
CREATE OR REPLACE FUNCTION public.can_make_pdf()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND plan <> 'free'
                    AND (plan_ends_at IS NULL OR plan_ends_at > now()))
      OR EXISTS (SELECT 1 FROM public.valid_resume_passes(auth.uid()) WHERE last_used_at > now() - interval '10 minutes')
      OR EXISTS (SELECT 1 FROM public.resume_free_uses WHERE user_id = auth.uid() AND kind = 'download'
                    AND last_used_at > now() - interval '10 minutes')
$$;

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
    'passes_sold', (SELECT count(*) FROM public.resume_passes))
$$;

REVOKE ALL ON FUNCTION public.valid_resume_passes(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.use_resume(uuid, text, text, text, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.undo_free_use(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resume_limit_stats() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_resume_pass() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_make_pdf() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.use_resume(uuid, text, text, text, text, text, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.valid_resume_passes(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.undo_free_use(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.resume_limit_stats() TO service_role;
GRANT EXECUTE ON FUNCTION public.has_resume_pass() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_make_pdf() TO authenticated;
GRANT EXECUTE ON FUNCTION public.free_resume_limit() TO anon, authenticated, service_role;

-- Same as before, plus: a paid ₹49 order adds one pass and 5 job checks, once.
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
        UPDATE public.profiles SET bonus_scans = GREATEST(COALESCE(bonus_scans, 0), 0) + 5 WHERE user_id = pay.user_id;
        INSERT INTO public.user_notifications (user_id, type, severity, title, body, cta_label, cta_url)
        VALUES (pay.user_id, 'billing_resume_paid', 'success', 'Payment successful: one more resume',
          'Thanks for your payment! Download one resume as PDF or Word as often as you like, with AI polish. We also added 5 job checks. There is no autopay.',
          'Open the builder', '/tools/resume-builder');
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

REVOKE ALL ON FUNCTION public.complete_order_payment(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_order_payment(text, text) TO service_role;

-- Same as before, except that a running subscription's scans are reset by its
-- payment only. They used to reset on the 1st as well, giving up to double.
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

  IF prof.scan_period_start IS NULL OR (prof.scan_period_start < current_month_start AND NOT renews_by_payment) THEN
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

REVOKE ALL ON FUNCTION public.consume_scan(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_scan(uuid) TO service_role;

-- Same as before, plus the one-time resume payment.
CREATE OR REPLACE FUNCTION public.record_checkout_outcome(_item text, _outcome text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  item_name text := CASE _item WHEN 'pro' THEN 'Pro' WHEN 'basic' THEN 'Basic' WHEN 'offer' THEN 'your offer' WHEN 'resume' THEN 'your resume' END;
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

REVOKE ALL ON FUNCTION public.record_checkout_outcome(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_checkout_outcome(text, text) TO authenticated;
