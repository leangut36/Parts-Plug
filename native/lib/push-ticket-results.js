function summarizeExpoPushTickets(tokens, tickets) {
  const safeTokens = Array.isArray(tokens) ? tokens.filter(token => typeof token === 'string' && token.length > 0) : [];
  const safeTickets = Array.isArray(tickets) ? tickets : [];
  let sent = 0;
  const invalidTokens = [];
  for (let index = 0; index < Math.min(safeTokens.length, safeTickets.length); index += 1) {
    const ticket = safeTickets[index];
    if (ticket?.status === 'ok') sent += 1;
    if (ticket?.status === 'error' && ticket?.details?.error === 'DeviceNotRegistered') {
      invalidTokens.push(safeTokens[index]);
    }
  }
  return { sent, attempted: safeTokens.length, invalidTokens };
}
module.exports = { summarizeExpoPushTickets };
