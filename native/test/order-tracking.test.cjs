'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeOrder, buildOrderTimeline, carrierTrackingUrl, formatOrderAmount } = require('../lib/order-tracking');

test('normalizes order amounts and participant fields safely', () => {
  const order = normalizeOrder({id:'o1',status:'shipped',amount_cents:1299,currency:'usd',buyer_id:'b',seller_id:'s'});
  assert.equal(order.amountCents,1299);
  assert.equal(order.currency,'USD');
  assert.equal(normalizeOrder({id:3,status:'paid'}),null);
});
test('rejects negative and non-integer amounts', () => {
  assert.equal(normalizeOrder({id:'o1',status:'paid',amount_cents:-1}).amountCents,null);
  assert.equal(normalizeOrder({id:'o1',status:'paid',amount_cents:'12.5'}).amountCents,null);
});
test('builds a chronological timeline scoped to one order', () => {
  const order={id:'o1',createdAt:'2026-12-01T00:00:00Z'};
  const rows=buildOrderTimeline(order,[
    {id:2,order_id:'o1',event_type:'shipped',created_at:'2026-12-03T00:00:00Z'},
    {id:3,order_id:'other',event_type:'noise',created_at:'2026-12-02T00:00:00Z'},
    {id:1,order_id:'o1',event_type:'paid',created_at:'2026-12-02T00:00:00Z'}
  ]);
  assert.deepEqual(rows.map(x=>x.id),['1','2']);
});
test('falls back to order creation when no events exist', () => {
  assert.equal(buildOrderTimeline({id:'o1',createdAt:'2026-12-01T00:00:00Z'}).length,1);
  assert.deepEqual(buildOrderTimeline({id:'o1'}),[]);
});
test('creates encoded tracking URLs only for supported carriers', () => {
  assert.equal(carrierTrackingUrl('UPS','1Z 999-AA1 23'),'https://www.ups.com/track?tracknum=1Z999AA123');
  assert.equal(carrierTrackingUrl('unknown','12345678'),null);
  assert.equal(carrierTrackingUrl('USPS',''),null);
  assert.equal(carrierTrackingUrl('UPS','1234567'),null);
  assert.equal(carrierTrackingUrl('UPS','12345678&evil=1'),null);
  assert.equal(carrierTrackingUrl('FedEx','ab123456'),'https://www.fedex.com/fedextrack/?trknbr=AB123456');
});
test('formats cents using the order currency', () => {
  assert.equal(formatOrderAmount({amountCents:1250,currency:'USD'}),'$12.50');
  assert.equal(formatOrderAmount({amountCents:null,currency:'USD'}),'Amount unavailable');
});

test('ignores malformed and duplicate timeline events and keeps stable ties', () => {
  const order={id:'o1',createdAt:'not-a-date'};
  const rows=buildOrderTimeline(order,[
    {id:1,order_id:'o1',event_type:'paid',created_at:'2026-12-02T00:00:00Z'},
    {id:1,order_id:'o1',event_type:'duplicate',created_at:'2026-12-03T00:00:00Z'},
    {id:2,order_id:'o1',event_type:'shipped',created_at:'invalid'},
    {id:3,order_id:'o1',event_type:'tracking_added',created_at:'2026-12-02T00:00:00Z'}
  ]);
  assert.deepEqual(rows.map(row=>row.id),['1','3']);
  assert.equal(rows[0].type, 'duplicate', 'newest version of a repeated event must win');
  assert.deepEqual(buildOrderTimeline(order,[{id:4,order_id:'o1',created_at:'invalid'}]),[]);
});

test('attaches a safe carrier link to each historical shipment event', () => {
  const rows = buildOrderTimeline({id:'o1'}, [
    {id:'ship-1',order_id:'o1',event_type:'tracking_added',carrier:'UPS',tracking_number:'1Z 999-AA1 23',created_at:'2026-12-03T00:00:00Z'},
    {id:'ship-2',order_id:'o1',event_type:'tracking_added',carrier:'Unknown',tracking_number:'12345678',created_at:'2026-12-04T00:00:00Z'},
    {id:'other',order_id:'elsewhere',event_type:'tracking_added',carrier:'UPS',tracking_number:'12345678',created_at:'2026-12-04T00:00:00Z'}
  ]);
  assert.equal(rows[0].trackingUrl, 'https://www.ups.com/track?tracknum=1Z999AA123');
  assert.equal(rows[1].trackingUrl, null);
  assert.equal(rows.length, 2);
});

test('resolves the latest valid shipment tracking event for the order', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const order = { id: 'o1', carrier: 'USPS', trackingNumber: '94001111222233334444' };
  const result = latestShipmentTracking(order, [
    { id: 1, order_id: 'o1', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-01T00:00:00Z' },
    { id: 2, order_id: 'o1', event_type: 'tracking_added', carrier: 'FedEx', tracking_number: '1234567890', created_at: '2026-12-02T00:00:00Z' },
    { id: 3, order_id: 'other', carrier: 'DHL', tracking_number: '12345678', created_at: '2026-12-03T00:00:00Z' },
    { id: 4, order_id: 'o1', carrier: 'Unknown', tracking_number: '12345678', created_at: '2026-12-04T00:00:00Z' }
  ]);
  assert.equal(result.carrier, 'FedEx');
  assert.equal(result.trackingNumber, '1234567890');
  assert.equal(result.sourceEventId, '2');
  assert.equal(result.trackingUrl, 'https://www.fedex.com/fedextrack/?trknbr=1234567890');
});
test('ignores non-shipment order events even if they contain stale tracking fields', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const result = latestShipmentTracking({ id: 'o1', carrier: 'USPS', trackingNumber: '94001111222233334444' }, [
    { id: 'paid', order_id: 'o1', event_type: 'paid', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-02T00:00:00Z' },
    { id: 'shipment', order_id: 'o1', event_type: 'tracking_added', carrier: 'FedEx', tracking_number: '1234567890', created_at: '2026-12-01T00:00:00Z' }
  ], Date.parse('2026-12-18T06:00:00Z'));
  assert.equal(result.sourceEventId, 'shipment');
  assert.equal(result.carrier, 'FedEx');
});

test('falls back to order tracking only when no valid event exists', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  assert.equal(latestShipmentTracking({ id: 'o1', carrier: 'UPS', trackingNumber: '12345678' }, []).carrier, 'UPS');
  assert.equal(latestShipmentTracking({ id: 'o1' }, []), null);
  assert.equal(latestShipmentTracking(null, []), null);
});


test('does not expose an active shipment for cancelled or refunded orders', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const events = [{ id: 'ship-1', order_id: 'o1', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-01T00:00:00Z' }];
  for (const status of ['cancelled', 'CANCELLED', 'refunded', 'REFUNDED']) {
    assert.equal(latestShipmentTracking({ id: 'o1', status, carrier: 'UPS', trackingNumber: '1Z999AA123' }, events), null);
  }
});

test('keeps historical carrier events visible after an order is cancelled', () => {
  const { buildOrderTimeline, latestShipmentTracking } = require('../lib/order-tracking');
  const order = { id: 'o1', status: 'cancelled' };
  const events = [{ id: 'ship-1', order_id: 'o1', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-01T00:00:00Z' }];
  assert.equal(latestShipmentTracking(order, events), null);
  assert.equal(buildOrderTimeline(order, events)[0].trackingUrl, 'https://www.ups.com/track?tracknum=1Z999AA123');
});


test('ignores future-dated shipment events when resolving current tracking', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const now = Date.parse('2026-12-18T06:00:00Z');
  const order = { id: 'o1', carrier: 'USPS', trackingNumber: '94001111222233334444' };
  const result = latestShipmentTracking(order, [
    { id: 'old', order_id: 'o1', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-17T06:00:00Z' },
    { id: 'future', order_id: 'o1', event_type: 'tracking_updated', carrier: 'FedEx', tracking_number: '1234567890', created_at: '2026-12-19T06:00:00Z' }
  ], now);
  assert.equal(result.sourceEventId, 'old');
  assert.equal(result.carrier, 'UPS');
});

test('falls back to order tracking when every shipment event is future-dated', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const now = Date.parse('2026-12-18T06:00:00Z');
  const result = latestShipmentTracking(
    { id: 'o1', carrier: 'USPS', trackingNumber: '94001111222233334444' },
    [{ id: 'future', order_id: 'o1', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-20T00:00:00Z' }],
    now
  );
  assert.equal(result.sourceEventId, null);
  assert.equal(result.carrier, 'USPS');
});

test('uses the latest corrected tracking event and ignores future corrections', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const now = Date.parse('2026-12-19T06:00:00Z');
  const result = latestShipmentTracking({ id: 'o1' }, [
    { id: 'initial', order_id: 'o1', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-17T06:00:00Z' },
    { id: 'corrected', order_id: 'o1', event_type: 'tracking_updated', carrier: 'FedEx', tracking_number: '1234567890', created_at: '2026-12-18T06:00:00Z' },
    { id: 'future-correction', order_id: 'o1', event_type: 'tracking_updated', carrier: 'DHL', tracking_number: '123456789012', created_at: '2026-12-20T06:00:00Z' }
  ], now);
  assert.equal(result.sourceEventId, 'corrected');
  assert.equal(result.carrier, 'FedEx');
  assert.equal(result.trackingNumber, '1234567890');
});


test('recognizes common full carrier names when generating buyer tracking links', () => {
  assert.equal(carrierTrackingUrl('United Parcel Service', '1Z999AA123'), 'https://www.ups.com/track?tracknum=1Z999AA123');
  assert.equal(carrierTrackingUrl('United States Postal Service', '94001111222233334444'), 'https://tools.usps.com/go/TrackConfirmAction?tLabels=94001111222233334444');
  assert.equal(carrierTrackingUrl('FedEx Express', '1234567890'), 'https://www.fedex.com/fedextrack/?trknbr=1234567890');
  assert.equal(carrierTrackingUrl('DHL Express', '1234567890'), 'https://www.dhl.com/global-en/home/tracking.html?tracking-id=1234567890');
  assert.equal(carrierTrackingUrl('United Parcel', '12345678'), null);
});


test('does not fall back to stale tracking after a malformed newer correction', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const result = latestShipmentTracking(
    { id: 'o1', carrier: 'USPS', trackingNumber: '94001111222233334444' },
    [
      { id: 'original', order_id: 'o1', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-17T06:00:00Z' },
      { id: 'bad-correction', order_id: 'o1', event_type: 'tracking_updated', carrier: 'Unknown Carrier', tracking_number: 'bad', created_at: '2026-12-18T06:00:00Z' }
    ],
    Date.parse('2026-12-19T06:00:00Z')
  );
  assert.equal(result, null);
});

test('ignores malformed correction timestamps while preserving the latest valid shipment', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const result = latestShipmentTracking({ id: 'o1' }, [
    { id: 'valid', order_id: 'o1', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-17T06:00:00Z' },
    { id: 'bad-date', order_id: 'o1', event_type: 'tracking_updated', carrier: 'FedEx', tracking_number: '1234567890', created_at: 'not-a-date' }
  ], Date.parse('2026-12-19T06:00:00Z'));
  assert.equal(result.sourceEventId, 'valid');
  assert.equal(result.carrier, 'UPS');
});

test('uses clear buyer-facing labels for order and shipment events', () => {
  const { orderEventLabel } = require('../lib/order-tracking');
  assert.equal(orderEventLabel('tracking_added'), 'Shipment dispatched · tracking added');
  assert.equal(orderEventLabel('tracking_updated'), 'Tracking information corrected');
  assert.equal(orderEventLabel('delivered'), 'Package delivered');
  assert.equal(orderEventLabel('custom_event_type'), 'custom event type');
  assert.equal(orderEventLabel(null), 'Order update');
});


test('buyer order UI does not revive stale order-level tracking after a correction is rejected', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const app = fs.readFileSync(path.join(__dirname, '..', 'App.js'), 'utf8');
  assert.match(app, /const trackingUrl = shipmentTracking\?\.trackingUrl \|\| null;/);
  assert.doesNotMatch(app, /shipmentTracking\?\.trackingUrl \|\| carrierTrackingUrl\(order\.carrier, order\.trackingNumber\)/);
});

test('uses a shipped event as the active tracking source when it includes carrier details', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const result = latestShipmentTracking({ id: 'o1' }, [
    { id: 'shipped-1', order_id: 'o1', event_type: 'shipped', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-19T10:00:00Z' }
  ], Date.parse('2026-12-20T10:00:00Z'));
  assert.equal(result.sourceEventId, 'shipped-1');
  assert.equal(result.carrier, 'UPS');
  assert.equal(result.trackingUrl, 'https://www.ups.com/track?tracknum=1Z999AA123');
});

test('a newer shipped event supersedes older tracking-added event', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const result = latestShipmentTracking({ id: 'o1' }, [
    { id: 'tracking', order_id: 'o1', event_type: 'tracking_added', carrier: 'USPS', tracking_number: '94001111222233334444', created_at: '2026-12-18T10:00:00Z' },
    { id: 'shipped', order_id: 'o1', event_type: 'shipped', carrier: 'FedEx', tracking_number: '1234567890', created_at: '2026-12-19T10:00:00Z' }
  ], Date.parse('2026-12-20T10:00:00Z'));
  assert.equal(result.sourceEventId, 'shipped');
  assert.equal(result.carrier, 'FedEx');
});


test('falls back to order creation when all supplied events are invalid', () => {
  const rows = buildOrderTimeline(
    { id: 'o-fallback', createdAt: '2026-12-20T12:00:00Z' },
    [
      { id: 'bad-date', order_id: 'o-fallback', event_type: 'paid', created_at: 'not-a-date' },
      { id: 'other-order', order_id: 'elsewhere', event_type: 'shipped', created_at: '2026-12-20T11:00:00Z' }
    ]
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'created-o-fallback');
  assert.equal(rows[0].type, 'order_created');
  assert.equal(rows[0].createdAt, '2026-12-20T12:00:00Z');
});


test('delivery events stop active tracking even while order status is stale', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const order = { id: 'o-delivered', status: 'shipped', carrier: 'UPS', trackingNumber: '1Z999AA123' };
  const events = [
    { id: 'ship', order_id: order.id, event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-18T10:00:00Z' },
    { id: 'delivered', order_id: order.id, event_type: 'delivered', created_at: '2026-12-19T10:00:00Z' }
  ];
  assert.equal(latestShipmentTracking(order, events, Date.parse('2026-12-20T10:00:00Z')), null);
});

test('future delivery events do not prematurely stop active tracking', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const order = { id: 'o-future-delivery', status: 'shipped' };
  const events = [
    { id: 'ship', order_id: order.id, event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-18T10:00:00Z' },
    { id: 'future-delivery', order_id: order.id, event_type: 'delivered', created_at: '2026-12-21T10:00:00Z' }
  ];
  assert.equal(latestShipmentTracking(order, events, Date.parse('2026-12-20T10:00:00Z')).sourceEventId, 'ship');
});


test('uses buyer-readable labels for common carrier scan milestones', () => {
  const { orderEventLabel } = require('../lib/order-tracking');
  const cases = {
    in_transit: 'Package in transit',
    arrived_at_facility: 'Arrived at carrier facility',
    departed_facility: 'Departed carrier facility',
    out_for_delivery: 'Out for delivery',
    delivery_attempted: 'Delivery attempted',
    available_for_pickup: 'Ready for pickup',
    pickup_complete: 'Package picked up',
    exception: 'Carrier reported a shipment exception',
    delayed: 'Shipment delayed',
    customs_clearance: 'Customs clearance in progress',
    customs_hold: 'Held by customs',
    return_to_sender: 'Returning to sender'
  };
  for (const [event, label] of Object.entries(cases)) assert.equal(orderEventLabel(event), label);
});


test('closes active outbound tracking after a return-to-sender scan but preserves the audit timeline', () => {
  const { latestShipmentTracking, buildOrderTimeline } = require('../lib/order-tracking');
  const order = { id: 'o-return', status: 'shipped', carrier: 'UPS', trackingNumber: '1Z999AA123' };
  const events = [
    { id: 'dispatch', order_id: 'o-return', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-20T10:00:00Z' },
    { id: 'return', order_id: 'o-return', event_type: 'return_to_sender', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-22T10:00:00Z' }
  ];
  const now = Date.parse('2026-12-23T10:00:00Z');
  assert.equal(latestShipmentTracking(order, events, now), null);
  assert.deepEqual(buildOrderTimeline(order, events).map(event => event.id), ['dispatch', 'return']);
});

test('does not close active tracking for a future-dated return-to-sender scan', () => {
  const { latestShipmentTracking } = require('../lib/order-tracking');
  const order = { id: 'o-future-return', status: 'shipped', carrier: 'UPS', trackingNumber: '1Z999AA123' };
  const events = [
    { id: 'return-future', order_id: 'o-future-return', event_type: 'return_to_sender', created_at: '2026-12-25T12:00:00Z' }
  ];
  assert.equal(latestShipmentTracking(order, events, Date.parse('2026-12-25T10:00:00Z')).carrier, 'UPS');
});
