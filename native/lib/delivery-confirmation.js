'use strict';

function deliveryConfirmationRequest(order) {
  if (!order || typeof order.id !== 'string' || !order.id.trim()) return { ok: false, error: 'Order could not be identified.' };
  if (order.role !== 'buyer' || order.testMode !== true || order.status !== 'shipped') return { ok: false, error: 'Only the buyer can confirm delivery of a shipped test order.' };
  return { ok: true, value: { p_order: order.id } };
}

module.exports = { deliveryConfirmationRequest };
