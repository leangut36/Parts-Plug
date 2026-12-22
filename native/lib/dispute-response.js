'use strict';

const OPEN_STATUSES = new Set(['open', 'reviewing']);
const CLOSED_STATUSES = new Set(['resolved', 'declined']);

function validTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function disputeResponseState(dispute) {
  if (!dispute || typeof dispute !== 'object') return null;
  const status = String(dispute.status || '').trim().toLowerCase();
  if (CLOSED_STATUSES.has(status)) {
    return { kind: 'closed', timestamp: null, label: 'Dispute closed' };
  }
  if (!OPEN_STATUSES.has(status)) return null;

  const respondedAt = dispute.seller_responded_at || dispute.sellerRespondedAt || null;
  const responseTimestamp = validTimestamp(respondedAt);
  if (responseTimestamp) {
    return { kind: 'responded', timestamp: responseTimestamp, label: 'Seller responded' };
  }

  // An invalid response timestamp must never be presented as proof of a seller
  // response. Fall back to the dispute's opening time and keep the case waiting.
  const openedAt = dispute.created_at || dispute.createdAt || null;
  return {
    kind: 'waiting',
    timestamp: validTimestamp(openedAt),
    label: 'Waiting for seller response'
  };
}

module.exports = { disputeResponseState, validTimestamp };
