function pushDispatchPayload(messageId) {
  if (typeof messageId !== 'string' || !/^[0-9a-f-]{36}$/i.test(messageId)) {
    return { ok: false, error: 'A valid message ID is required.' };
  }
  return { ok: true, value: { messageId } };
}
function pushDispatchResult(result) {
  if (!result || typeof result !== 'object') return { sent: 0, attempted: 0 };
  const sent = Number.isInteger(result.sent) && result.sent > 0 ? result.sent : 0;
  const attempted = Number.isInteger(result.attempted) && result.attempted > 0 ? result.attempted : 0;
  return { sent, attempted };
}
module.exports = { pushDispatchPayload, pushDispatchResult };
