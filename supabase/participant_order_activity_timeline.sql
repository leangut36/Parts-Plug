-- Immutable participant-visible order activity timeline.
CREATE TABLE IF NOT EXISTS public.marketplace_order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.marketplace_orders(id) ON DELETE CASCADE,
  actor_id uuid,
  event_type text NOT NULL CHECK (event_type IN ('order_created','status_changed','tracking_added','tracking_updated')),
  from_status text,
  to_status text,
  carrier text,
  tracking_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketplace_order_events_order_created_idx ON public.marketplace_order_events(order_id,created_at,id);
ALTER TABLE public.marketplace_order_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS order_events_participant_read ON public.marketplace_order_events;
CREATE POLICY order_events_participant_read ON public.marketplace_order_events FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.marketplace_orders o WHERE o.id=marketplace_order_events.order_id
 AND (o.buyer_id=(SELECT auth.uid()) OR o.seller_id=(SELECT auth.uid()))));
REVOKE ALL ON public.marketplace_order_events FROM anon,authenticated;
GRANT SELECT ON public.marketplace_order_events TO authenticated;
REVOKE ALL ON SEQUENCE public.marketplace_order_events_id_seq FROM anon,authenticated;

CREATE OR REPLACE FUNCTION public.record_marketplace_order_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_type text;
BEGIN
 IF TG_OP='INSERT' THEN
  INSERT INTO public.marketplace_order_events(order_id,actor_id,event_type,to_status,carrier,tracking_number)
  VALUES(NEW.id,NEW.buyer_id,'order_created',NEW.status,NEW.carrier,NEW.tracking_number);
  RETURN NEW;
 END IF;
 IF NEW.status IS DISTINCT FROM OLD.status THEN
  v_type:='status_changed';
  IF NEW.status='shipped' AND (NEW.tracking_number IS DISTINCT FROM OLD.tracking_number OR NEW.carrier IS DISTINCT FROM OLD.carrier) THEN v_type:='tracking_added'; END IF;
  INSERT INTO public.marketplace_order_events(order_id,actor_id,event_type,from_status,to_status,carrier,tracking_number)
  VALUES(NEW.id,auth.uid(),v_type,OLD.status,NEW.status,NEW.carrier,NEW.tracking_number);
 ELSIF NEW.tracking_number IS DISTINCT FROM OLD.tracking_number OR NEW.carrier IS DISTINCT FROM OLD.carrier THEN
  INSERT INTO public.marketplace_order_events(order_id,actor_id,event_type,from_status,to_status,carrier,tracking_number)
  VALUES(NEW.id,auth.uid(),'tracking_updated',OLD.status,NEW.status,NEW.carrier,NEW.tracking_number);
 END IF;
 RETURN NEW;
END; $function$;
REVOKE ALL ON FUNCTION public.record_marketplace_order_event() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS marketplace_order_activity_audit ON public.marketplace_orders;
CREATE TRIGGER marketplace_order_activity_audit AFTER INSERT OR UPDATE OF status,carrier,tracking_number
 ON public.marketplace_orders FOR EACH ROW EXECUTE FUNCTION public.record_marketplace_order_event();
INSERT INTO public.marketplace_order_events(order_id,actor_id,event_type,to_status,carrier,tracking_number)
SELECT o.id,o.buyer_id,'order_created',o.status,o.carrier,o.tracking_number FROM public.marketplace_orders o
WHERE NOT EXISTS (SELECT 1 FROM public.marketplace_order_events e WHERE e.order_id=o.id) ON CONFLICT DO NOTHING;
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='marketplace_order_events' AND policyname='order_events_participant_read') THEN RAISE EXCEPTION 'Participant read policy missing'; END IF;
 IF has_table_privilege('anon','public.marketplace_order_events','SELECT') THEN RAISE EXCEPTION 'Anonymous order-event access must remain blocked'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='marketplace_order_activity_audit' AND NOT tgisinternal) THEN RAISE EXCEPTION 'Order activity trigger missing'; END IF;
END $$;