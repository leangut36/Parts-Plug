-- Keep review eligibility consistent in the database, not only in the client.
-- A delivered order with an active dispute cannot receive a public review yet.
CREATE OR REPLACE FUNCTION public.submit_test_review(p_order uuid, p_rating integer, p_body text)
RETURNS void
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.marketplace_orders
    WHERE id = p_order
      AND buyer_id = (SELECT auth.uid())
      AND test_mode
      AND status = 'delivered'
  ) THEN
    RAISE EXCEPTION 'Delivered test order required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.marketplace_order_events latest_delivery
    WHERE latest_delivery.id = (
      SELECT event.id
      FROM public.marketplace_order_events event
      WHERE event.order_id = p_order
        AND event.to_status = 'delivered'
      ORDER BY event.created_at DESC, event.id DESC
      LIMIT 1
    )
      AND latest_delivery.actor_id = (SELECT auth.uid())
  ) THEN
    RAISE EXCEPTION 'Buyer receipt confirmation required before review' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.test_order_disputes dispute
    WHERE dispute.order_id = p_order
      AND lower(dispute.status) IN ('open', 'reviewing')
  ) THEN
    RAISE EXCEPTION 'Resolve the active dispute before submitting a review' USING ERRCODE = '42501';
  END IF;

  IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5
     OR p_body IS NULL OR char_length(btrim(p_body)) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Invalid review' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.test_order_reviews(order_id, rating, body)
  VALUES (p_order, p_rating, btrim(p_body));
END;
$function$;
