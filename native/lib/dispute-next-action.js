'use strict';

const OPEN = new Set(['open', 'reviewing']);
const CLOSED = new Set(['resolved', 'declined']);

function disputeNextAction(dispute, viewerId) {
  if (!dispute || typeof dispute !== 'object') return null;
  const id = typeof viewerId === 'string' ? viewerId.trim() : '';
  const buyerId = typeof dispute.buyer_id === 'string' ? dispute.buyer_id : dispute.buyerId;
  const sellerId = typeof dispute.seller_id === 'string' ? dispute.seller_id : dispute.sellerId;
  if (!id || (id !== buyerId && id !== sellerId)) return null;

  const status = String(dispute.status || '');
  if (CLOSED.has(status)) {
    return { role: id === buyerId ? 'buyer' : 'seller', state: 'closed', action: 'none', label: 'Dispute closed', detail: 'This case is closed. Keep the order record and any supporting evidence for your records.' };
  }
  if (!OPEN.has(status)) return null;

  const role = id === buyerId ? 'buyer' : 'seller';
  const respondedAt = dispute.seller_responded_at || dispute.sellerRespondedAt;
  if (typeof respondedAt === 'string' && Number.isFinite(Date.parse(respondedAt))) {
    return role === 'buyer'
      ? { role, state: 'seller_responded', action: 'review_response', label: 'Review seller response', detail: 'Read the seller response and add a factual follow-up if important information is missing.' }
      : { role, state: 'seller_responded', action: 'await_buyer', label: 'Response recorded', detail: 'Your response is recorded. Watch for a buyer follow-up or case update.' };
  }

  return role === 'seller'
    ? { role, state: 'awaiting_seller', action: 'respond', label: 'Seller response needed', detail: 'Review the order timeline and provide a factual response with relevant tracking or fulfillment evidence.' }
    : { role, state: 'awaiting_seller', action: 'wait_or_add_evidence', label: 'Waiting for seller response', detail: 'Keep relevant order, delivery and conversation records. Add concise evidence if it helps explain the issue.' };
}

module.exports = { disputeNextAction };
