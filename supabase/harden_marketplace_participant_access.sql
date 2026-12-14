-- PartsPlug security and RLS hardening
REVOKE EXECUTE ON FUNCTION public.open_test_dispute(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_test_dispute(uuid, text, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_test_review(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_test_review(uuid, integer, text) TO authenticated;

DROP POLICY IF EXISTS reply_read ON public.offer_replies;
CREATE POLICY reply_read ON public.offer_replies FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.offers o JOIN public.listings l ON l.id=o.listing_id
 WHERE o.id=offer_replies.offer_id AND (o.buyer=(SELECT auth.uid()) OR l.user_id=(SELECT auth.uid()))));
DROP POLICY IF EXISTS reply_write ON public.offer_replies;
CREATE POLICY reply_write ON public.offer_replies FOR INSERT TO authenticated
WITH CHECK (author=(SELECT auth.uid()) AND EXISTS (
 SELECT 1 FROM public.offers o JOIN public.listings l ON l.id=o.listing_id
 WHERE o.id=offer_replies.offer_id AND (o.buyer=(SELECT auth.uid()) OR l.user_id=(SELECT auth.uid()))));

DROP POLICY IF EXISTS notes_read ON public.test_dispute_notes;
CREATE POLICY notes_read ON public.test_dispute_notes FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.test_order_disputes d JOIN public.marketplace_orders o ON o.id=d.order_id
 WHERE d.order_id=test_dispute_notes.order_id AND o.test_mode
 AND (o.buyer_id=(SELECT auth.uid()) OR o.seller_id=(SELECT auth.uid()))));
DROP POLICY IF EXISTS notes_add ON public.test_dispute_notes;
CREATE POLICY notes_add ON public.test_dispute_notes FOR INSERT TO authenticated
WITH CHECK (author_id=(SELECT auth.uid()) AND EXISTS (
 SELECT 1 FROM public.test_order_disputes d JOIN public.marketplace_orders o ON o.id=d.order_id
 WHERE d.order_id=test_dispute_notes.order_id AND d.status IN ('open','reviewing') AND o.test_mode
 AND (o.buyer_id=(SELECT auth.uid()) OR o.seller_id=(SELECT auth.uid()))));

DROP POLICY IF EXISTS push_owner ON public.push_subscriptions;

DROP POLICY IF EXISTS messages_read ON public.listing_messages;
CREATE POLICY messages_read ON public.listing_messages FOR SELECT TO authenticated
USING (buyer=(SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.listings l
 WHERE l.id=listing_messages.listing_id AND l.user_id=(SELECT auth.uid())));
DROP POLICY IF EXISTS messages_send ON public.listing_messages;
CREATE POLICY messages_send ON public.listing_messages FOR INSERT TO authenticated
WITH CHECK (sender=(SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.listings l
 WHERE l.id=listing_messages.listing_id AND l.user_id<>listing_messages.buyer
 AND (listing_messages.buyer=(SELECT auth.uid()) OR l.user_id=(SELECT auth.uid()))));

DROP POLICY IF EXISTS offer_read ON public.offers;
CREATE POLICY offer_read ON public.offers FOR SELECT TO authenticated
USING (buyer=(SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.listings l
 WHERE l.id=offers.listing_id AND l.user_id=(SELECT auth.uid())));
DROP POLICY IF EXISTS offer_write ON public.offers;
CREATE POLICY offer_write ON public.offers FOR INSERT TO authenticated
WITH CHECK (buyer=(SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.listings l
 WHERE l.id=offers.listing_id AND l.user_id<>(SELECT auth.uid())));

DROP POLICY IF EXISTS profile_insert ON public.seller_profiles;
CREATE POLICY profile_insert ON public.seller_profiles FOR INSERT TO authenticated
WITH CHECK (user_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS profile_update ON public.seller_profiles;
CREATE POLICY profile_update ON public.seller_profiles FOR UPDATE TO authenticated
USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));

DROP POLICY IF EXISTS review_write ON public.seller_reviews;
CREATE POLICY review_write ON public.seller_reviews FOR INSERT TO authenticated
WITH CHECK (reviewer=(SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.listings l
 WHERE l.id=seller_reviews.listing_id AND l.user_id<>(SELECT auth.uid())));

DROP POLICY IF EXISTS dispute_open ON public.test_order_disputes;
CREATE POLICY dispute_open ON public.test_order_disputes FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.marketplace_orders o WHERE o.id=test_order_disputes.order_id
 AND o.buyer_id=(SELECT auth.uid()) AND o.status IN ('paid','shipped','delivered') AND o.test_mode));
DROP POLICY IF EXISTS dispute_read ON public.test_order_disputes;
CREATE POLICY dispute_read ON public.test_order_disputes FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.marketplace_orders o WHERE o.id=test_order_disputes.order_id
 AND (o.buyer_id=(SELECT auth.uid()) OR o.seller_id=(SELECT auth.uid())) AND o.test_mode));

DO $$
BEGIN
 IF has_function_privilege('anon','public.open_test_dispute(uuid,text,text)','EXECUTE')
 OR has_function_privilege('anon','public.submit_test_review(uuid,integer,text)','EXECUTE') THEN
  RAISE EXCEPTION 'anonymous buyer write RPC execution is still enabled';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='offer_replies' AND policyname='reply_read') THEN
  RAISE EXCEPTION 'offer participant policy missing';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='test_dispute_notes' AND policyname='notes_read') THEN
  RAISE EXCEPTION 'dispute participant policy missing';
 END IF;
END $$;

CREATE OR REPLACE FUNCTION public.open_test_dispute(p_order uuid, p_reason text, p_details text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path TO ''
AS $function$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 IF p_reason IS NULL OR p_reason NOT IN ('not_received','not_as_described','damaged','other')
 OR p_details IS NULL OR char_length(trim(p_details)) NOT BETWEEN 10 AND 2000 THEN
 RAISE EXCEPTION 'Invalid dispute details' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.marketplace_orders WHERE id=p_order AND buyer_id=(SELECT auth.uid())
 AND test_mode AND status IN ('paid','shipped','delivered')) THEN
 RAISE EXCEPTION 'Order not eligible' USING ERRCODE='42501'; END IF;
 INSERT INTO public.test_order_disputes(order_id,reason,details) VALUES(p_order,p_reason,trim(p_details))
 ON CONFLICT(order_id) DO NOTHING;
 IF NOT FOUND THEN RAISE EXCEPTION 'A dispute already exists'; END IF;
END; $function$;

CREATE OR REPLACE FUNCTION public.submit_test_review(p_order uuid, p_rating integer, p_body text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path TO ''
AS $function$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.marketplace_orders WHERE id=p_order
 AND buyer_id=(SELECT auth.uid()) AND test_mode AND status='delivered') THEN
 RAISE EXCEPTION 'Delivered test order required' USING ERRCODE='42501'; END IF;
 IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 OR p_body IS NULL
 OR char_length(btrim(p_body)) NOT BETWEEN 1 AND 1000 THEN
 RAISE EXCEPTION 'Invalid review' USING ERRCODE='22023'; END IF;
 INSERT INTO public.test_order_reviews(order_id,rating,body) VALUES(p_order,p_rating,btrim(p_body));
END; $function$;
GRANT EXECUTE ON FUNCTION public.open_test_dispute(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_test_review(uuid,integer,text) TO authenticated;

DROP POLICY IF EXISTS test_review_insert ON public.test_order_reviews;
CREATE POLICY test_review_insert ON public.test_order_reviews FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.marketplace_orders o WHERE o.id=test_order_reviews.order_id
 AND o.buyer_id=(SELECT auth.uid()) AND o.status='delivered' AND o.test_mode));
DROP POLICY IF EXISTS test_review_read ON public.test_order_reviews;
CREATE POLICY test_review_read ON public.test_order_reviews FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.marketplace_orders o WHERE o.id=test_order_reviews.order_id
 AND (o.buyer_id=(SELECT auth.uid()) OR o.seller_id=(SELECT auth.uid())) AND o.test_mode));

DO $$
BEGIN
 IF (SELECT prosecdef FROM pg_proc WHERE oid='public.open_test_dispute(uuid,text,text)'::regprocedure) THEN
 RAISE EXCEPTION 'open_test_dispute must be SECURITY INVOKER'; END IF;
 IF (SELECT prosecdef FROM pg_proc WHERE oid='public.submit_test_review(uuid,integer,text)'::regprocedure) THEN
 RAISE EXCEPTION 'submit_test_review must be SECURITY INVOKER'; END IF;
 IF has_function_privilege('anon','public.open_test_dispute(uuid,text,text)','EXECUTE')
 OR has_function_privilege('anon','public.submit_test_review(uuid,integer,text)','EXECUTE') THEN
 RAISE EXCEPTION 'anonymous execution is still enabled'; END IF;
END $$;