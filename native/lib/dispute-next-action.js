'use strict';

const { disputeResponseDeadline } = require('./dispute-response-deadline');
const OPEN = new Set(['open', 'reviewing']);
const CLOSED = new Set(['resolved', 'declined']);

function disputeNextActionBase(dispute, viewerId, now = Date.now()) {
  if (!dispute || typeof dispute !== 'object' || Array.isArray(dispute)) return null;
  const id = typeof viewerId === 'string' ? viewerId.trim() : '';
  const buyerId = typeof dispute.buyer_id === 'string' ? dispute.buyer_id : dispute.buyerId;
  const sellerId = typeof dispute.seller_id === 'string' ? dispute.seller_id : dispute.sellerId;
  if (!id || (id !== buyerId && id !== sellerId)) return null;
  const status = String(dispute.status || '').trim().toLowerCase();
  const role = id === buyerId ? 'buyer' : 'seller';
  if (CLOSED.has(status)) return { role, state: 'closed', action: 'none', label: 'Dispute closed', detail: 'This case is closed. Keep the order record and any supporting evidence for your records.' };
  if (!OPEN.has(status)) return null;
  const respondedAt = dispute.seller_responded_at || dispute.sellerRespondedAt;
  if (typeof respondedAt === 'string' && Number.isFinite(Date.parse(respondedAt))) {
    return role === 'buyer'
      ? { role, state: 'seller_responded', action: 'review_response', label: 'Review seller response', detail: 'Read the seller response and add a factual follow-up if important information is missing.' }
      : { role, state: 'seller_responded', action: 'await_buyer', label: 'Response recorded', detail: 'Your response is recorded. Watch for a buyer follow-up or case update.' };
  }
  const rawDeadline = dispute.response_due_at || dispute.responseDueAt;
  const deadline = typeof rawDeadline === 'string' ? Date.parse(rawDeadline) : NaN;
  const current = typeof now === 'number' ? now : Date.parse(now);
  if (!Number.isFinite(current)) throw new TypeError('now must be a valid timestamp');
  if (Number.isFinite(deadline) && deadline < current) {
    return role === 'seller'
      ? { role, state: 'response_overdue', action: 'respond_urgently', label: 'Seller response overdue', detail: 'The recorded response deadline has passed. Submit a factual response with relevant order and fulfillment evidence as soon as possible.' }
      : { role, state: 'response_overdue', action: 'review_overdue', label: 'Seller response overdue', detail: 'The recorded seller response deadline has passed. Keep your order and delivery evidence and use the case support controls if you need assistance.' };
  }
  return role === 'seller'
    ? { role, state: 'awaiting_seller', action: 'respond', label: 'Seller response needed', detail: 'Review the order timeline and provide a factual response with relevant tracking or fulfillment evidence.' }
    : { role, state: 'awaiting_seller', action: 'wait_or_add_evidence', label: 'Waiting for seller response', detail: 'Keep relevant order, delivery and conversation records. Add concise evidence if it helps explain the issue.' };
}

function disputeNextAction(dispute, viewerId, now = Date.now()) {
  const result = disputeNextActionBase(dispute, viewerId, now);
  if (!result) return null;
  const responseDeadline = disputeResponseDeadline(dispute, now);
  const deadlineDetail = responseDeadline?.deadline
    ? ` Response target: ${new Date(responseDeadline.deadline).toLocaleString()} (${responseDeadline.remainingHours} hour(s) ${responseDeadline.kind === 'overdue' ? 'overdue' : 'remaining'}).`
    : responseDeadline?.kind === 'deadline_unavailable'
      ? ' A response target has not been recorded.'
      : '';
  return { ...result, detail: result.detail + deadlineDetail, responseDeadline };
}

module.exports = { disputeNextAction };
