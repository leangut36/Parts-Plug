'use strict';

const { disputeNextAction } = require('./dispute-next-action');

function summarizeDisputeInbox(disputes, viewerId, now = Date.now()) {
  const summary = { total: 0, overdue: 0, needsMyResponse: 0, waitingOnOtherParty: 0, closed: 0 };
  if (!Array.isArray(disputes) || typeof viewerId !== 'string' || !viewerId.trim()) return summary;
  for (const dispute of disputes) {
    const guidance = disputeNextAction(dispute, viewerId, now);
    if (!guidance) continue;
    if (guidance.state === 'closed') { summary.closed += 1; continue; }
    summary.total += 1;
    if (guidance.state === 'response_overdue') summary.overdue += 1;
    if (['respond', 'respond_urgently'].includes(guidance.action)) summary.needsMyResponse += 1;
    if (['wait_or_add_evidence', 'await_buyer', 'review_response', 'review_overdue'].includes(guidance.action)) summary.waitingOnOtherParty += 1;
  }
  return summary;
}

module.exports = { summarizeDisputeInbox };
