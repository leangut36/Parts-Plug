'use strict';

const OPEN_STATUSES = new Set(['open', 'reviewing']);
const CLOSED_STATUSES = new Set(['resolved', 'declined']);

function disputeResponseState(dispute) {
  if (!dispute || typeof dispute !== 'object') return null;
  const status = String(dispute.status || '');
  if (CLOSED_STATUSES.has(status)) {
    return { kind: 'closed', timestamp: null, label: 'Dispute closed' };
  }
  if (!OPEN_STATUSES.has(status)) return null;

  const respondedAt = dispute.seller_responded_at || dispute.sellerRespondedAt || null;
  if (respondedAt) {
    const parsed = Date.parse(respondedAt);
    if (Number.isFinite(parsed)) {
      return { kind: 'responded', timestamp: new Date(parsed).toISOString(), label: 'Seller responded' };
    }
  }

  // Keep the buyer-facing dispute timeline anchored to when the case was opened.
  // Do not imply an SLA or response deadline that the marketplace has not defined.
  const openedAt = dispute.created_at || dispute.createdAt || null;
  const openedTime = openedAt ? Date.parse(openedAt) : NaN;
  return {
    kind: 'waiting',
    timestamp: Number.isFinite(openedTime) ? new Date(openedTime).toISOString() : null,
    label: 'Waiting for seller response'
  };
}

module.exports = { disputeResponseState };
