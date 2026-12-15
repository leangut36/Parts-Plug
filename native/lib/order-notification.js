const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function orderEventRequest(eventId) {
  if (typeof eventId !== 'string' || !UUID.test(eventId)) return { ok:false, error:'A valid order event ID is required.' };
  return { ok:true, value:{ eventId } };
}

function orderNotificationTarget(event, order, userId) {
  if (!event || !order || !UUID.test(String(event.id || '')) || event.order_id !== order.id) return null;
  if (!userId || event.actor_id !== userId || order.test_mode !== true) return null;
  if (userId !== order.buyer_id && userId !== order.seller_id) return null;
  const recipientId = userId === order.buyer_id ? order.seller_id : order.buyer_id;
  if (!recipientId || recipientId === userId) return null;
  return { recipientId, orderId:order.id, eventType:event.event_type };
}

module.exports = { orderEventRequest, orderNotificationTarget };
