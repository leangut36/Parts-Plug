'use strict';

const CARRIERS = {
  ups: 'https://www.ups.com/track?tracknum=',
  usps: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=',
  fedex: 'https://www.fedex.com/fedextrack/?trknbr=',
  dhl: 'https://www.dhl.com/global-en/home/tracking.html?tracking-id='
};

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
  const rows = events.filter(e => e && e.order_id === order.id && e.created_at)
    .map(e => ({
      id: String(e.id),
      type: String(e.event_type || 'update'),
      status: e.to_status || null,
      carrier: e.carrier || null,
      trackingNumber: e.tracking_number || null,
      createdAt: e.created_at
    }));
  if (!rows.length && order.createdAt) rows.push({
    id: 'created-' + order.id, type: 'order_created', status: 'created',
    carrier: null, trackingNumber: null, createdAt: order.createdAt
  });
  return rows.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

function carrierTrackingUrl(carrier, trackingNumber) {
  const key = String(carrier || '').toLowerCase().replace(/[^a-z]/g, '');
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

module.exports = { normalizeOrder, buildOrderTimeline, carrierTrackingUrl, formatOrderAmount };
