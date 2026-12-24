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
  const participants = new Set([buyerId, sellerId].filter(Boolean));
  const caseEvidence = (Array.isArray(evidence) ? evidence : []).filter(item => item && item.order_id === order.id && participants.has(item.uploader_id) && typeof item.object_path === 'string' && item.object_path.trim());
  const caseNotes = (Array.isArray(notes) ? notes : []).filter(item => item && item.order_id === order.id && participants.has(item.author_id) && typeof item.body === 'string' && validDate(item.created_at)).sort((a, b) => validDate(b.created_at) - validDate(a.created_at));
  const deadline = validDate(dispute.response_due_at || dispute.responseDueAt); const latest = caseNotes[0] || null; const status = String(dispute.status || '').trim().toLowerCase();
  return {
    orderId: order.id, status, role: action.role, nextAction: action.action, nextActionLabel: action.label, nextActionDetail: action.detail,
    isClosed: status === 'resolved' || status === 'declined', responseDeadline: deadline === null ? null : new Date(deadline).toISOString(),
    responseOverdue: deadline !== null && deadline < (typeof now === 'number' ? now : Date.parse(now)) && !dispute.seller_responded_at && !dispute.sellerRespondedAt,
    evidenceCount: caseEvidence.length,
    evidenceByType: caseEvidence.reduce((counts, item) => { const type = typeof item.mime_type === 'string' && item.mime_type.includes('/') ? item.mime_type.toLowerCase().split('/')[0] : 'other'; counts[type] = (counts[type] || 0) + 1; return counts; }, {}),
    evidenceManifest: buildDisputeEvidenceManifest(caseEvidence, order.id, buyerId, sellerId),
    noteCount: caseNotes.length,
    latestNote: latest ? { authorRole: latest.author_id === buyerId ? 'buyer' : 'seller', createdAt: new Date(validDate(latest.created_at)).toISOString(), preview: latest.body.trim().replace(/\s+/g, ' ').slice(0, 160) } : null
  };
}
module.exports = { buildDisputeCaseSummary };
