'use strict';

const CARRIERS = Object.freeze(['ups', 'usps', 'fedex', 'dhl']);
const TRACKING_PATTERN = /^[A-Z0-9]{8,40}$/;

function validateShipmentUpdate(order, carrier, trackingNumber, viewerId) {
  if (!order || typeof order.id !== 'string' || order.test_mode !== true) {
    return { ok: false, error: 'Shipment updates are available only for test-mode orders.' };
  }
  if (!viewerId || order.seller_id !== viewerId) {
    return { ok: false, error: 'Only the order seller can record shipment.' };
  }
  if (String(order.status || '').toLowerCase() !== 'paid') {
    return { ok: false, error: 'Only paid, unshipped orders can be dispatched.' };
  }
  const normalizedCarrier = String(carrier || '').trim().toLowerCase();
  if (!CARRIERS.includes(normalizedCarrier)) {
    return { ok: false, error: 'Choose UPS, USPS, FedEx or DHL.' };
  }
  const normalizedTracking = String(trackingNumber || '').replace(/[\\s-]/g, '').toUpperCase();
  if (!TRACKING_PATTERN.test(normalizedTracking)) {
    return { ok: false, error: 'Tracking numbers must contain 8–40 letters or numbers.' };
  }
  return { ok: true, value: { p_order_id: order.id, p_carrier: normalizedCarrier, p_tracking_number: normalizedTracking } };
}

module.exports = { CARRIERS, TRACKING_PATTERN, validateShipmentUpdate };
