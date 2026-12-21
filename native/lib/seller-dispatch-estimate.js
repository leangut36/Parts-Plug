'use strict';

function sellerDispatchEstimate(profile, from = new Date()) {
  const days = Number(profile?.handlingDays ?? profile?.handling_days);
  if (!Number.isInteger(days) || days < 1 || days > 14) return null;
  const start = from instanceof Date ? from : new Date(from);
  if (!Number.isFinite(start.getTime())) return null;
  const target = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + days));
  return {
    handlingDays: days,
    dispatchBy: target.toISOString().slice(0, 10),
    label: `Typically dispatches within ${days} calendar day${days === 1 ? '' : 's'}`
  };
}

module.exports = { sellerDispatchEstimate };
