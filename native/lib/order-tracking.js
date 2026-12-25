'use strict';

const CARRIERS = {
  ups: 'https://www.ups.com/track?tracknum=',
  usps: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=',
  fedex: 'https://www.fedex.com/fedextrack/?trknbr=',
  dhl: 'https://www.dhl.com/global-en/home/tracking.html?tracking-id='
};


const ORDER_EVENT_LABELS = Object.freeze({
  order_created: 'Order placed',
  status_changed: 'Order status changed',
  tracking_added: 'Shipment dispatched · tracking added',
  tracking_updated: 'Tracking information corrected',
  paid: 'Payment recorded',
  shipped: 'Shipment dispatched',
  delivered: 'Package delivered',
  cancelled: 'Order cancelled',
  refunded: 'Order refunded',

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
  return_to_sender: 'Returning to sender',
});

const TRACKING_EVENT_STATUS = Object.freeze({
  delivery_attempted: { category: 'attention', attentionRequired: true, terminal: false },
  exception: { category: 'attention', attentionRequired: true, terminal: false },
  delayed: { category: 'attention', attentionRequired: true, terminal: false },
  customs_hold: { category: 'attention', attentionRequired: true, terminal: false },
  return_to_sender: { category: 'attention', attentionRequired: true, terminal: true },
  delivered: { category: 'delivered', attentionRequired: false, terminal: true },
  delivery_confirmed: { category: 'delivered', attentionRequired: false, terminal: true },
  pickup_complete: { category: 'delivered', attentionRequired: false, terminal: true },
  out_for_delivery: { category: 'out_for_delivery', attentionRequired: false, terminal: false },
  available_for_pickup: { category: 'pickup', attentionRequired: false, terminal: false },
  in_transit: { category: 'in_transit', attentionRequired: false, terminal: false },
  arrived_at_facility: { category: 'in_transit', attentionRequired: false, terminal: false },
  departed_facility: { category: 'in_transit', attentionRequired: false, terminal: false },
  customs_clearance: { category: 'in_transit', attentionRequired: false, terminal: false }
});

function trackingEventStatus(eventType) {
  const key = typeof eventType === 'string' ? eventType.trim().toLowerCase() : '';
  return TRACKING_EVENT_STATUS[key] || { category: 'update', attentionRequired: false, terminal: false };
}

function orderEventLabel(eventType) {
  const key = typeof eventType === 'string' ? eventType.trim().toLowerCase() : '';
  return ORDER_EVENT_LABELS[key] || (key ? key.replace(/_/g, ' ') : 'Order update');
}

function normalizeOrder(row) {
  if (!row || typeof row.id !== 'string' || typeof row.status !== 'string') return null;
  const amount = Number(row.amount_cents);
  return {
    id: row.id,
    listingId: row.listing_id || '',
    buyerId: row.buyer_id || '',
    sellerId: row.seller_id || '',
    status: row.status,
    amountCents: Number.isInteger(amount) && amount >= 0 ? amount : null,
    currency: String(row.currency || 'USD').toUpperCase(),
    carrier: String(row.carrier || '').trim(),
    trackingNumber: String(row.tracking_number || '').trim(),
    createdAt: row.created_at || null,
    role: row.viewerRole || null,
    testMode: row.test_mode === true
  };
}

function buildOrderTimeline(order, events = []) {
  if (!order) return [];
  const byId = new Map();
  const rows = events.filter(e => e && e.order_id === order.id && e.created_at)
    .map((e, index) => {
      const timestamp = Date.parse(e.created_at);
      const id = String(e.id ?? '');
      if (!id || !Number.isFinite(timestamp)) return null;
      return {
        id,
        type: String(e.event_type || 'update'),
        status: e.to_status || null,
        carrier: e.carrier || null,
        trackingNumber: e.tracking_number || null,
        trackingUrl: carrierTrackingUrl(e.carrier, e.tracking_number),
        ...trackingEventStatus(e.event_type),
        createdAt: e.created_at,
        _timestamp: timestamp,
        _index: index
      };
    }).filter(Boolean);
  for (const row of rows) {
    const previous = byId.get(row.id);
    if (!previous || Date.parse(row.createdAt) > Date.parse(previous.createdAt)) byId.set(row.id, row);
  }
  const uniqueRows = [...byId.values()];
  if (!uniqueRows.length && order.createdAt && Number.isFinite(Date.parse(order.createdAt))) uniqueRows.push({
    id: 'created-' + order.id, type: 'order_created', status: 'created',
    carrier: null, trackingNumber: null, createdAt: order.createdAt,
    _timestamp: Date.parse(order.createdAt), _index: 0
  });
  return uniqueRows.sort((a, b) => a._timestamp - b._timestamp || a._index - b._index)
    .map(({ _timestamp, _index, ...event }) => event);
}

const CARRIER_ALIASES = Object.freeze({
  ups: 'ups',
  unitedparcelservice: 'ups',
  usps: 'usps',
  unitedstatespostalservice: 'usps',
  fedex: 'fedex',
  fedexexpress: 'fedex',
  dhl: 'dhl',
  dhlexpress: 'dhl'
});

function carrierTrackingUrl(carrier, trackingNumber) {
  const entered = String(carrier || '').toLowerCase().replace(/[^a-z]/g, '');
  const key = CARRIER_ALIASES[entered];
  const raw = String(trackingNumber || '').trim();
  // Apply the same conservative format accepted when a seller records shipment.
  // This prevents untrusted legacy/database values from becoming arbitrary query strings.
  const number = raw.replace(/[ -]/g, '').toUpperCase();
  if (!CARRIERS[key] || !/^[A-Z0-9]{8,40}$/.test(number)) return null;
  return CARRIERS[key] + encodeURIComponent(number);
}

function formatOrderAmount(order) {
  if (!order || order.amountCents === null) return 'Amount unavailable';
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: /^[A-Z]{3}$/.test(order.currency) ? order.currency : 'USD'
  }).format(order.amountCents / 100);
}

function latestShipmentTracking(order, events = [], nowMs = Date.now()) {
  if (!order || typeof order.id !== 'string') return null;
  // A terminal order must not present an old tracking number as its active shipment.
  // Historical shipment events remain available in the timeline for audit purposes.
  const orderStatus = String(order.status || '').toLowerCase();
  if (orderStatus === 'cancelled' || orderStatus === 'refunded') return null;
  // A recorded delivery is terminal even when the order row's status update lags.
  // Keep historical tracking in the timeline, but never present it as an active parcel.
  // A carrier return-to-sender scan closes the active outbound shipment too.
  // Keep the historical event visible, but do not offer the old parcel as active tracking.
  const returnedToSender = (Array.isArray(events) ? events : []).some(event =>
    event && event.order_id === order.id &&
    String(event.event_type || '').trim().toLowerCase() === 'return_to_sender' &&
    Number.isFinite(Date.parse(event.created_at)) && Date.parse(event.created_at) <= nowMs
  );
  if (returnedToSender) return null;
  const delivered = (Array.isArray(events) ? events : []).some(event =>
    event && event.order_id === order.id &&
    ['delivered', 'delivery_confirmed'].includes(String(event.event_type || '').toLowerCase()) &&
    Number.isFinite(Date.parse(event.created_at)) && Date.parse(event.created_at) <= nowMs
  );
  if (delivered) return null;
  const shipmentEvents = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id && event.created_at &&
      (event.event_type === 'shipped' || event.event_type === 'tracking_added' || event.event_type === 'tracking_updated'))
    .map(event => ({ event, timestamp: Date.parse(event.created_at) }))
    .filter(item => Number.isFinite(item.timestamp) && item.timestamp <= nowMs)
    .sort((a, b) => b.timestamp - a.timestamp || String(b.event.id || '').localeCompare(String(a.event.id || '')));
  if (shipmentEvents.length) {
    // A newer correction supersedes the previous tracking number even if the
    // correction is malformed. Never silently send buyers to a stale parcel.
    const { event } = shipmentEvents[0];
    const trackingUrl = carrierTrackingUrl(event.carrier, event.tracking_number);
    if (!trackingUrl) return null;
    return {
      carrier: String(event.carrier).trim(),
      trackingNumber: String(event.tracking_number).trim(),
      trackingUrl,
      sourceEventId: String(event.id || '')
    };
  }
  const trackingUrl = carrierTrackingUrl(order.carrier, order.trackingNumber);
  return trackingUrl ? {
    carrier: String(order.carrier).trim(),
    trackingNumber: String(order.trackingNumber).trim(),
    trackingUrl,
    sourceEventId: null
  } : null;
}

module.exports = { orderEventLabel, trackingEventStatus, normalizeOrder, buildOrderTimeline, carrierTrackingUrl, formatOrderAmount, latestShipmentTracking };
