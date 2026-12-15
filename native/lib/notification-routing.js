function notificationConversationTarget(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (data.screen !== 'messages') return null;
  const listingId = typeof data.listingId === 'string' ? data.listingId.trim() : '';
  if (!/^[0-9a-f-]{36}$/i.test(listingId)) return null;
  return { screen: 'messages', listingId };
}

function findConversationForNotification(conversations, target) {
  if (!target || target.screen !== 'messages') return null;
  const matches = (Array.isArray(conversations) ? conversations : [])
    .filter(thread => thread && thread.listing_id === target.listingId);
  return matches.length === 1 ? matches[0] : null;
}

module.exports = { notificationConversationTarget, findConversationForNotification };
