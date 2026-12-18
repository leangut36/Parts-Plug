'use strict';

function disputeResponseState(dispute) {
  if (!dispute) return null;
  const status = String(dispute.status || '');
  const respondedAt = dispute.seller_responded_at || dispute.sellerRespondedAt || null;
  if (respondedAt) {
    const parsed = Date.parse(respondedAt);
    return { kind: 'responded', timestamp: Number.isFinite(parsed) ? new Date(parsed).toISOString() : null, label: 'Seller responded' };
  }
  if (status === 'resolved' || status === 'declined') return { kind: 'closed', timestamp: null, label: 'Dispute closed' };
  return { kind: 'waiting', timestamp: null, label: 'Waiting for seller response' };
}

module.exports = { disputeResponseState };
