-- Allow normalized carrier milestones to be persisted in the order audit timeline.
-- Carrier ingestion remains a trusted server-side responsibility; this only widens
-- the event vocabulary and does not grant clients additional table privileges.
ALTER TABLE public.marketplace_order_events
  DROP CONSTRAINT IF EXISTS marketplace_order_events_event_type_check;

ALTER TABLE public.marketplace_order_events
  ADD CONSTRAINT marketplace_order_events_event_type_check
  CHECK (event_type = ANY (ARRAY[
    'order_created',
    'status_changed',
    'tracking_added',
    'tracking_updated',
    'delivery_confirmed',
    'in_transit',
    'arrived_at_facility',
    'departed_facility',
    'out_for_delivery',
    'delivery_attempted',
    'available_for_pickup',
    'pickup_complete',
    'exception',
    'delayed',
    'customs_clearance',
    'customs_hold',
    'return_to_sender',
    'delivered'
  ]::text[]));
