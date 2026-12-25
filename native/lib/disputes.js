'use strict';

const REASONS = ['not_received','not_as_described','damaged','other'];
const ELIGIBLE_STATUSES = ['paid','shipped','delivered'];
const MAX_DETAILS = 2000;

function validateDispute(order, reason, details, viewerId, existingDisputes = []) {
  if (!order || order.test_mode !== true) return { ok:false, error:'Disputes are currently available only for test-mode orders.' };
  if (!viewerId || order.buyer_id !== viewerId) return { ok:false, error:'Only the buyer can open a dispute.' };
  if (!ELIGIBLE_STATUSES.includes(order.status)) return { ok:false, error:'This order is not eligible for a dispute.' };
  if (Array.isArray(existingDisputes) && existingDisputes.some(dispute => dispute && (dispute.orderId === order.id || dispute.order_id === order.id))) return { ok:false, error:'A dispute has already been opened for this order. Continue in the existing dispute thread.' };
  if (!REASONS.includes(reason)) return { ok:false, error:'Choose a valid dispute reason.' };
  const body = String(details || '').trim();
  if (body.length < 10 || body.length > MAX_DETAILS) return { ok:false, error:'Details must be between 10 and 2,000 characters.' };
  return { ok:true, value:{ order_id:order.id, reason, details:body } };
}

function disputeRpcArgs(value) {
  if (!value || typeof value.order_id !== 'string' || !REASONS.includes(value.reason) || typeof value.details !== 'string') return null;
  return { p_order:value.order_id, p_reason:value.reason, p_details:value.details };
}

function validateDisputeNote(body) {
  const value = String(body || '').trim();
  if (value.length < 10 || value.length > MAX_DETAILS) return { ok:false, error:'A response must be between 10 and 2,000 characters.' };
  return { ok:true, body:value };
}

function disputeNoteAuthorLabel(note, order) {
  if (!note || !order || !note.author_id) return 'Participant';
  if (note.author_id === (order.buyerId || order.buyer_id)) return 'Buyer';
  if (note.author_id === (order.sellerId || order.seller_id)) return 'Seller';
  return 'Participant';
}

const DISPUTE_TRANSITIONS = {
  open: ['reviewing'],
  reviewing: ['resolved', 'declined'],
  resolved: [],
  declined: []
};

function validateDisputeTransition(dispute, nextStatus, actorRole) {
  if (!dispute || !Object.prototype.hasOwnProperty.call(DISPUTE_TRANSITIONS, dispute.status)) {
    return { ok:false, error:'This dispute has an unsupported status.' };
  }
  if (!DISPUTE_TRANSITIONS[dispute.status].includes(nextStatus)) {
    return { ok:false, error:'This dispute cannot move to that status.' };
  }
  if (actorRole !== 'moderator' && actorRole !== 'admin') {
    return { ok:false, error:'Only an authorized dispute moderator can change dispute status.' };
  }
  return { ok:true, value:{ order_id:dispute.orderId || dispute.order_id, from:dispute.status, to:nextStatus } };
}

function normalizeDispute(row) {
  if (!row || typeof row.order_id !== 'string' || !Object.prototype.hasOwnProperty.call(DISPUTE_TRANSITIONS, row.status)) return null;
  const terminal = DISPUTE_TRANSITIONS[row.status].length === 0;
  return {
    orderId:row.order_id, reason:row.reason, details:row.details, status:row.status,
    createdAt:row.created_at || null, resolutionNote:row.resolution_note || null,
    responseDueAt:row.response_due_at || null, sellerRespondedAt:row.seller_responded_at || null,
    isTerminal:terminal, canRespond:!terminal
  };
}

module.exports = { REASONS, DISPUTE_TRANSITIONS, validateDispute, disputeRpcArgs, validateDisputeNote, validateDisputeTransition, normalizeDispute, disputeNoteAuthorLabel };
