-- Migration: 20261130210000_p2e_atomic_idempotency_and_versions.sql
-- Adds atomic DB-level idempotency reservation (race-condition safe under concurrent requests)
-- and tracks ai_enrichment_version alongside engine_version (2.1.0) and scoring_config_version (2.1.0).

ALTER TABLE public.ats_idempotency_cache
  ADD COLUMN IF NOT EXISTS ai_enrichment_version text NOT NULL DEFAULT 'deterministic_only',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'completed' CHECK (status IN ('reserved', 'completed'));

ALTER TABLE public.ats_idempotency_cache
  ALTER COLUMN v2_result DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.reserve_ats_idempotency(
  _user_id uuid,
  _idempotency_key text,
  _engine_version text,
  _scoring_config_version text,
  _ai_enrichment_version text DEFAULT 'deterministic_only'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.ats_idempotency_cache%ROWTYPE;
BEGIN
  -- Attempt atomic single-winner insert
  INSERT INTO public.ats_idempotency_cache (
    user_id,
    idempotency_key,
    engine_version,
    scoring_config_version,
    ai_enrichment_version,
    status,
    v2_result
  )
  VALUES (
    _user_id,
    _idempotency_key,
    _engine_version,
    _scoring_config_version,
    _ai_enrichment_version,
    'reserved',
    NULL
  )
  ON CONFLICT (user_id, idempotency_key) DO NOTHING;

  IF FOUND THEN
    RETURN jsonb_build_object('outcome', 'acquired', 'v2_result', NULL);
  END IF;

  -- Another request already created or completed this key; inspect row under lock
  SELECT * INTO v_row
  FROM public.ats_idempotency_cache
  WHERE user_id = _user_id
    AND idempotency_key = _idempotency_key
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'acquired', 'v2_result', NULL);
  END IF;

  IF v_row.status = 'completed' AND v_row.v2_result IS NOT NULL AND v_row.expires_at > now() THEN
    RETURN jsonb_build_object('outcome', 'hit', 'v2_result', v_row.v2_result);
  END IF;

  -- Stale reservation (> 60s old) or expired cache can be re-acquired safely
  IF (v_row.status = 'reserved' AND v_row.created_at < now() - interval '60 seconds')
     OR v_row.expires_at <= now() THEN
    UPDATE public.ats_idempotency_cache
    SET status = 'reserved',
        v2_result = NULL,
        engine_version = _engine_version,
        scoring_config_version = _scoring_config_version,
        ai_enrichment_version = _ai_enrichment_version,
        created_at = now(),
        expires_at = now() + interval '7 days'
    WHERE id = v_row.id;
    RETURN jsonb_build_object('outcome', 'acquired', 'v2_result', NULL);
  END IF;

  RETURN jsonb_build_object('outcome', 'in_flight', 'v2_result', NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_ats_idempotency(
  _user_id uuid,
  _idempotency_key text,
  _engine_version text,
  _scoring_config_version text,
  _ai_enrichment_version text,
  _v2_result jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.ats_idempotency_cache (
    user_id,
    idempotency_key,
    engine_version,
    scoring_config_version,
    ai_enrichment_version,
    status,
    v2_result,
    expires_at
  )
  VALUES (
    _user_id,
    _idempotency_key,
    _engine_version,
    _scoring_config_version,
    _ai_enrichment_version,
    'completed',
    _v2_result,
    now() + interval '7 days'
  )
  ON CONFLICT (user_id, idempotency_key)
  DO UPDATE SET
    status = 'completed',
    engine_version = EXCLUDED.engine_version,
    scoring_config_version = EXCLUDED.scoring_config_version,
    ai_enrichment_version = EXCLUDED.ai_enrichment_version,
    v2_result = EXCLUDED.v2_result,
    expires_at = EXCLUDED.expires_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_ats_idempotency(
  _user_id uuid,
  _idempotency_key text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.ats_idempotency_cache
  WHERE user_id = _user_id
    AND idempotency_key = _idempotency_key
    AND status = 'reserved';
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_ats_idempotency(uuid, text, text, text, text) FROM anon, authenticated, public;
REVOKE ALL ON FUNCTION public.complete_ats_idempotency(uuid, text, text, text, text, jsonb) FROM anon, authenticated, public;
REVOKE ALL ON FUNCTION public.release_ats_idempotency(uuid, text) FROM anon, authenticated, public;
GRANT EXECUTE ON FUNCTION public.reserve_ats_idempotency(uuid, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_ats_idempotency(uuid, text, text, text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_ats_idempotency(uuid, text) TO service_role;
