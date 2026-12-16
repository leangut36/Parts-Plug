'use strict';

const CARRIERS = Object.freeze(['UPS', 'USPS', 'FedEx', 'DHL']);

function validateShipment(order, carrier, trackingNumber) {
  if (!order || order.role !== 'seller' || order.status !== 'paid' || order.testMode !== true) {
    return { ok: false, error: 'Only the seller can ship a paid test order.' };
  }
  const normalizedCarrier = CARRIERS.find(value => value.toLowerCase() === String(carrier || '').trim().toLowerCase());
  const rawTracking = String(trackingNumber || '').trim();
  // Carriers and customers commonly display tracking IDs with spaces or hyphens.
  // Normalize only those presentation separators; reject all other punctuation.
  const tracking = rawTracking.replace(/[ -]/g, '').toUpperCase();
  if (!normalizedCarrier) return { ok: false, error: 'Choose UPS, USPS, FedEx or DHL.' };
  if (!/^[A-Za-z0-9]{8,40}$/.test(tracking)) {
    return { ok: false, error: 'Tracking numbers must contain 8–40 letters or numbers.' };
  }
  return { ok: true, value: { p_order: order.id, p_carrier: normalizedCarrier, p_tracking: tracking } };
}

module.exports = { CARRIERS, validateShipment };
