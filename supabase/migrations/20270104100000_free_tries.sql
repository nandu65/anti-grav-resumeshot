-- One free try each of the AI rewrite, comparing resumes and the skill gap plan.
-- Counted like the free resumes: per person and per device, so a second account adds nothing.

ALTER TABLE public.resume_free_uses DROP CONSTRAINT IF EXISTS resume_free_uses_kind_check;
ALTER TABLE public.resume_free_uses ADD CONSTRAINT resume_free_uses_kind_check
  CHECK (kind IN ('download', 'polish', 'recruiter', 'rewrite', 'compare', 'skill_gap'));

-- For a rewrite, _ref is the check result it opens. That result then stays open.
CREATE OR REPLACE FUNCTION public.use_free_try(
  _user_id uuid, _kind text, _ref text,
  _device text, _fingerprint text, _network text, _commit boolean
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  salt text;
  mail text;
  user_plan text;
  mail_h text; dev_h text; fp_h text; net_h text;
  used int; own int;
  new_id uuid;
BEGIN
  IF _kind IS NULL OR _kind NOT IN ('rewrite', 'compare', 'skill_gap') THEN RAISE EXCEPTION 'unknown kind'; END IF;
  -- One at a time, so two quick clicks or two tabs can't both get the free try.
  IF _commit THEN PERFORM pg_advisory_xact_lock(hashtext('use_resume')); END IF;

  PERFORM public.expire_ended_plans(_user_id);
  SELECT plan INTO user_plan FROM public.profiles WHERE user_id = _user_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('allowed', false, 'reason', 'no_profile'); END IF;
  IF user_plan IN ('pro', 'max') THEN
    RETURN jsonb_build_object('allowed', true, 'source', 'plan', 'plan', user_plan);
  END IF;

  IF _kind = 'rewrite' THEN
    IF NOT EXISTS (SELECT 1 FROM public.optimizations WHERE id::text = _ref AND user_id = _user_id) THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'not_found');
    END IF;
    IF EXISTS (SELECT 1 FROM public.resume_free_uses WHERE user_id = _user_id AND kind = 'rewrite' AND resume_key = _ref) THEN
      RETURN jsonb_build_object('allowed', true, 'source', 'again', 'plan', user_plan);
    END IF;
  END IF;

  -- The same scrambled marks as in use_resume, so both recognise the same person and device.
  SELECT value #>> '{}' INTO salt FROM public.app_settings WHERE app_settings.key = 'hash_salt';
  SELECT lower(email) INTO mail FROM auth.users WHERE id = _user_id;
  mail := regexp_replace(mail, '\+[^@]*@', '@');
  IF mail ~ '@(gmail|googlemail)\.com$' THEN mail := replace(split_part(mail, '@', 1), '.', '') || '@gmail.com'; END IF;
  mail_h := encode(sha256(convert_to(salt || 'mail' || NULLIF(mail, ''), 'UTF8')), 'hex');
  dev_h := encode(sha256(convert_to(salt || 'device' || NULLIF(_device, ''), 'UTF8')), 'hex');
  fp_h := encode(sha256(convert_to(salt || 'look' || NULLIF(_fingerprint, ''), 'UTF8')), 'hex');
  net_h := encode(sha256(convert_to(salt || 'net' || NULLIF(_network, ''), 'UTF8')), 'hex');

  SELECT count(*), count(*) FILTER (WHERE user_id = _user_id OR email_hash = mail_h) INTO used, own
    FROM public.resume_free_uses
   WHERE kind = _kind
     AND (user_id = _user_id OR email_hash = mail_h OR device_hash = dev_h
       OR (fingerprint_hash = fp_h AND network_hash = net_h AND created_at > now() - interval '3 days'));
  IF used > 0 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'limit', 'plan', user_plan,
      'counted_by', CASE WHEN own > 0 THEN 'account' ELSE 'device' END);
  END IF;

  IF _commit THEN
    INSERT INTO public.resume_free_uses (user_id, kind, resume_key, email_hash, device_hash, fingerprint_hash, network_hash)
    VALUES (_user_id, _kind, CASE WHEN _kind = 'rewrite' THEN _ref ELSE '-' END, mail_h, dev_h, fp_h, net_h)
    RETURNING id INTO new_id;
  END IF;
  RETURN jsonb_build_object('allowed', true, 'source', 'free', 'plan', user_plan, 'use_id', new_id);
END;
$function$;

-- For the signed-in person: which tries are used, and which result the rewrite opened.
CREATE OR REPLACE FUNCTION public.my_free_tries()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'rewrite', (SELECT resume_key FROM public.resume_free_uses WHERE user_id = auth.uid() AND kind = 'rewrite' ORDER BY created_at LIMIT 1),
    'compare', EXISTS (SELECT 1 FROM public.resume_free_uses WHERE user_id = auth.uid() AND kind = 'compare'),
    'skill_gap', EXISTS (SELECT 1 FROM public.resume_free_uses WHERE user_id = auth.uid() AND kind = 'skill_gap'))
$$;

REVOKE ALL ON FUNCTION public.use_free_try(uuid, text, text, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.use_free_try(uuid, text, text, text, text, text, boolean) TO service_role;
REVOKE ALL ON FUNCTION public.my_free_tries() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_free_tries() TO authenticated;
