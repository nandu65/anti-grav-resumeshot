-- Completes a one-off payment in one transaction: marks it paid, counts its
-- coupon and credits its offer. Called by both the checkout page and the
-- Razorpay webhook, in any order and any number of times.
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
