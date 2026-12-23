'use strict';

function disputeEvidenceChecklist(dispute, order, evidence = [], notes = []) {
  if (!dispute || !order || dispute.orderId !== order.id) return null;
  const role = order.viewerRole;
  if (role !== 'buyer' && role !== 'seller') return null;
  const status = String(dispute.status || '').toLowerCase();
  const closed = ['resolved', 'declined'].includes(status);
  const files = Array.isArray(evidence) ? evidence.filter(item => item && item.order_id === order.id) : [];
  const messages = Array.isArray(notes) ? notes.filter(item => item && item.order_id === order.id && typeof item.body === 'string' && item.body.trim()) : [];
  const tracking = Boolean(order.trackingNumber || order.tracking_number);
  const items = [
    { key: 'order', label: 'Order details', complete: Boolean(order.id && order.createdAt), detail: 'Keep the order reference and purchase date.' },
    { key: 'tracking', label: 'Tracking or delivery record', complete: tracking || files.length > 0, detail: 'Attach carrier tracking, delivery confirmation or relevant photos.' },
    { key: 'conversation', label: 'Case conversation', complete: messages.length > 0, detail: 'Keep responses factual and specific to this order.' },
    { key: 'evidence', label: 'Supporting evidence', complete: files.length > 0, detail: 'Add relevant photos or documents when they help explain the issue.' }
  ];
  const completed = items.filter(item => item.complete).length;
  const next = closed ? null : items.find(item => !item.complete) || null;
  return {
    role,
    closed,
    completed,
    total: items.length,
    items,
    nextAction: next ? { key: next.key, label: next.label, detail: next.detail } : null,
    summary: closed ? 'Case closed — retain the order record and submitted evidence.' : `${completed} of ${items.length} evidence checks complete`
  };
}

module.exports = { disputeEvidenceChecklist };
