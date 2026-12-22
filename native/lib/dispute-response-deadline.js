'use strict';

function timestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

const ACTIVE_STATUSES = new Set(['open', 'reviewing']);
const CLOSED_STATUSES = new Set(['resolved', 'declined']);

/** Classify only known dispute states using a persisted deadline; never invent an SLA. */
function disputeResponseDeadline(dispute, now = Date.now()) {
  if (!dispute || typeof dispute !== 'object' || Array.isArray(dispute)) return null;
  const status = String(dispute.status || '').trim().toLowerCase();
  if (CLOSED_STATUSES.has(status)) {
    return { kind: 'closed', deadline: null, remainingHours: null, label: 'Dispute closed' };
  }
  if (!ACTIVE_STATUSES.has(status)) {
    return { kind: 'unsupported_status', deadline: null, remainingHours: null, label: 'Dispute status unavailable' };
  }
  const responded = timestamp(dispute.seller_responded_at || dispute.sellerRespondedAt);
  if (responded !== null) {
    return { kind: 'responded', deadline: null, remainingHours: null, label: 'Seller responded' };
  }
  const rawDeadline = dispute.response_due_at || dispute.responseDueAt || null;
  const due = timestamp(rawDeadline);
  if (due === null) {
    return { kind: 'deadline_unavailable', deadline: null, remainingHours: null, label: 'Response deadline unavailable' };
  }
  const current = typeof now === 'number' ? now : timestamp(now);
  if (!Number.isFinite(current)) throw new TypeError('now must be a valid timestamp');
  const delta = due - current;
  const remainingHours = Math.ceil(Math.abs(delta) / 3600000);
  if (delta < 0) return { kind: 'overdue', deadline: new Date(due).toISOString(), remainingHours, label: 'Seller response overdue' };
  if (delta <= 24 * 3600000) return { kind: 'due_soon', deadline: new Date(due).toISOString(), remainingHours, label: 'Seller response due within 24 hours' };
  return { kind: 'on_time', deadline: new Date(due).toISOString(), remainingHours, label: 'Seller response window open' };
}

function summarizeDisputeResponseDeadlines(disputes, now = Date.now()) {
  const rows = Array.isArray(disputes) ? disputes : [];
  const results = rows.map(dispute => ({ dispute, ...disputeResponseDeadline(dispute, now) })).filter(row => row.kind);
  const counts = { overdue: 0, due_soon: 0, on_time: 0, responded: 0, closed: 0, deadline_unavailable: 0, unsupported_status: 0 };
  for (const row of results) counts[row.kind] += 1;
  return { total: results.length, counts, results: results.sort((a, b) => {
    const priority = { overdue: 0, due_soon: 1, on_time: 2, deadline_unavailable: 3, unsupported_status: 4, responded: 5, closed: 6 };
    return priority[a.kind] - priority[b.kind] || (a.remainingHours ?? Infinity) - (b.remainingHours ?? Infinity);
  }) };
}

module.exports = { disputeResponseDeadline, summarizeDisputeResponseDeadlines };
