'use strict';

function buildDisputeActivity(dispute, notes = [], evidence = []) {
  if (!dispute || typeof dispute !== 'object') return [];
  const orderId = dispute.orderId || dispute.order_id;
  if (typeof orderId !== 'string' || !orderId) return [];
  const items = [];
  const add = (item) => {
    const timestamp = Date.parse(item.createdAt || '');
    if (!Number.isFinite(timestamp)) return;
    items.push({ ...item, timestamp });
  };
  add({ id: 'opened', type: 'opened', actor: 'Buyer', title: 'Dispute opened', body: dispute.details || '', createdAt: dispute.createdAt || dispute.created_at });
  if (Array.isArray(notes)) notes.forEach(note => {
    if (!note || note.order_id !== orderId || typeof note.id !== 'string') return;
    add({ id: 'note:' + note.id, type: 'response', actor: note.authorLabel || 'Participant', title: 'Case response', body: String(note.body || ''), createdAt: note.created_at });
  });
  if (Array.isArray(evidence)) evidence.forEach(file => {
    if (!file || file.order_id !== orderId || typeof file.id !== 'string') return;
    add({ id: 'evidence:' + file.id, type: 'evidence', actor: 'Participant', title: 'Private evidence attached', body: String(file.mime_type || 'File') + ' · ' + Math.max(0, Math.round(Number(file.size_bytes || 0) / 1024)) + ' KB', createdAt: file.created_at, evidenceId: file.id });
  });
  if (dispute.sellerRespondedAt || dispute.seller_responded_at) add({ id: 'seller-first-response', type: 'seller_response', actor: 'Seller', title: 'First seller response recorded', body: '', createdAt: dispute.sellerRespondedAt || dispute.seller_responded_at });
  if (dispute.resolvedAt || dispute.resolved_at) add({ id: 'resolved', type: 'resolution', actor: 'Moderator', title: 'Case ' + String(dispute.status || 'updated'), body: String(dispute.resolutionNote || dispute.resolution_note || ''), createdAt: dispute.resolvedAt || dispute.resolved_at });
  return items.sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));
}

module.exports = { buildDisputeActivity, summarizeDisputeTiming };
