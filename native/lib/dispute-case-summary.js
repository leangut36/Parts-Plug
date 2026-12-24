'use strict';
const { disputeNextAction } = require('./dispute-next-action');
const { buildDisputeEvidenceManifest } = require('./dispute-evidence-manifest');
function validDate(value) { if (typeof value !== 'string') return null; const time = Date.parse(value); return Number.isFinite(time) ? time : null; }
function buildDisputeCaseSummary({ dispute, order, evidence = [], notes = [] } = {}, viewerId, now = Date.now()) {
  if (!dispute || !order || typeof dispute.order_id !== 'string' || dispute.order_id !== order.id || typeof viewerId !== 'string' || !Number.isFinite(typeof now === 'number' ? now : Date.parse(now))) return null;
  const buyerId = order.buyer_id || order.buyerId; const sellerId = order.seller_id || order.sellerId;
  if (viewerId !== buyerId && viewerId !== sellerId) return null;
  const action = disputeNextAction({ ...dispute, buyer_id: buyerId, seller_id: sellerId }, viewerId, now);
  if (!action) return null;
  const evidenceManifest = buildDisputeEvidenceManifest(evidence, order.id, buyerId, sellerId);
  const caseNotes = (Array.isArray(notes) ? notes : []).filter(item => item && item.order_id === order.id && [buyerId, sellerId].includes(item.author_id) && typeof item.body === 'string' && validDate(item.created_at)).sort((a, b) => validDate(b.created_at) - validDate(a.created_at));
  const deadline = validDate(dispute.response_due_at || dispute.responseDueAt); const latest = caseNotes[0] || null; const status = String(dispute.status || '').trim().toLowerCase();
  return {
    orderId: order.id, status, role: action.role, nextAction: action.action, nextActionLabel: action.label, nextActionDetail: action.detail,
    isClosed: status === 'resolved' || status === 'declined', responseDeadline: deadline === null ? null : new Date(deadline).toISOString(),
    responseOverdue: deadline !== null && deadline < (typeof now === 'number' ? now : Date.parse(now)) && !dispute.seller_responded_at && !dispute.sellerRespondedAt,
    evidenceCount: evidenceManifest?.count || 0,
    evidenceByType: evidenceManifest?.byType || {},
    evidenceRejectedCount: evidenceManifest?.rejectedCount || 0,
    evidenceDuplicateCount: evidenceManifest?.duplicateCount || 0,
    evidenceWithinStorageLimit: evidenceManifest?.withinStorageLimit ?? true,
    evidenceManifest,
    noteCount: caseNotes.length,
    latestNote: latest ? { authorRole: latest.author_id === buyerId ? 'buyer' : 'seller', createdAt: new Date(validDate(latest.created_at)).toISOString(), preview: latest.body.trim().replace(/\\s+/g, ' ').slice(0, 160) } : null
  };
}
module.exports = { buildDisputeCaseSummary };
