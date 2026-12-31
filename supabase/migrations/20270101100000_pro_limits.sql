-- Pro covers 3 different names every 30 days, with as many versions and downloads of each as people
-- like, so one account can't make resumes for a whole class. AI polish is counted in generate-resume.

-- The names a Pro account downloaded, scrambled like in resume_free_uses.
CREATE TABLE IF NOT EXISTS public.pro_names (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  resume_key text NOT NULL,
  taken_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resume_key)
);

-- People who bought Pro when it said "unlimited" keep that for the time they have paid for.
DO $$
BEGIN
  IF to_regclass('public.pro_no_limits') IS NULL THEN
    CREATE TABLE public.pro_no_limits (
      user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      until timestamptz NOT NULL
    );
    INSERT INTO public.pro_no_limits (user_id, until)
    SELECT user_id, COALESCE(plan_ends_at, current_period_end, now() + interval '30 days')
      FROM public.profiles WHERE plan = 'pro';
  END IF;
END $$;

ALTER TABLE public.pro_names ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_no_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pro_names, public.pro_no_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pro_names, public.pro_no_limits TO service_role;

-- Same as before, plus the names a Pro account can use.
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
  max_names int := 3;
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

  IF user_plan = 'pro' AND EXISTS (SELECT 1 FROM public.pro_no_limits WHERE user_id = _user_id AND until > now()) THEN
    RETURN info || jsonb_build_object('allowed', true, 'source', 'plan', 'no_limits', true);
  END IF;
  -- Only a Pro download takes one of the names. AI polish has its own monthly count.
  IF (user_plan = 'pro' AND _kind <> 'download') OR (user_plan NOT IN ('free', 'pro') AND _kind <> 'polish') THEN
    RETURN info || jsonb_build_object('allowed', true, 'source', 'plan');
  END IF;

  SELECT id INTO found_id FROM public.valid_resume_passes(_user_id) WHERE resume_key = key LIMIT 1;
  IF found_id IS NOT NULL THEN
    IF _commit THEN UPDATE public.resume_passes SET last_used_at = now() WHERE id = found_id; END IF;
    RETURN info || jsonb_build_object('allowed', true, 'source', 'pass');
  END IF;

  IF user_plan = 'pro' THEN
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

  SELECT id INTO found_id FROM public.valid_resume_passes(_user_id) WHERE resume_key IS NULL ORDER BY created_at LIMIT 1;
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
