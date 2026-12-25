'use strict';
function normalizeReviewBody(body) {
  const raw = String(body ?? '').normalize('NFC');
  // Reject invisible C0/C1 controls and zero-width formatting characters instead
  // of silently storing text that renders differently across clients.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/u.test(raw)) {
    return { ok: false, error: 'Remove invisible control characters from your review.' };
  }
  const text = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/gu, ' ').trim();
  if (text.length < 5 || text.length > 1000) {
    return { ok: false, error: 'Review text must be between 5 and 1,000 characters.' };
  }
  return { ok: true, value: text };
}
function validateOrderReview(order, rating, body, viewerId) {
  if (!order || order.test_mode !== true) return {ok:false,error:'Reviews are currently available only for test-mode orders.'};
  if (!viewerId || order.buyer_id !== viewerId) return {ok:false,error:'Only the buyer can review this order.'};
  if (order.status !== 'delivered') return {ok:false,error:'A review is available after delivery.'};
  const stars=Number(rating);
  if (!Number.isInteger(stars) || stars<1 || stars>5) return {ok:false,error:'Choose a rating from 1 to 5.'};
  const normalized = normalizeReviewBody(body);
  if (!normalized.ok) return {ok:false,error:normalized.error};
  return {ok:true,value:{order_id:order.id,rating:stars,body:normalized.value}};
}
function orderReviewAvailability(order, existingReviews = [], viewerId, disputes = []) {
  if (!order || order.test_mode !== true) return { eligible:false, reason:'Test orders only.' };
  if (!viewerId || order.buyer_id !== viewerId) return { eligible:false, reason:'Only the buyer can review.' };
  if (order.status !== 'delivered') return { eligible:false, reason:'Review unlocks after delivery.' };
  if (existingReviews.some(review => review && (review.orderId === order.id || review.order_id === order.id))) return { eligible:false, reason:'This order already has a review.', reviewed:true };
  const activeDispute = Array.isArray(disputes) && disputes.some(dispute => dispute && (dispute.orderId === order.id || dispute.order_id === order.id) && ['open', 'reviewing'].includes(String(dispute.status || '').toLowerCase()));
  if (activeDispute) return { eligible:false, reason:'A review unlocks after the open order dispute is resolved or declined.', disputed:true };
  return { eligible:true, reason:null, reviewed:false };
}
function normalizeOrderReview(row) {
  const rating=Number(row?.rating);
  if(!row||typeof row.order_id!=='string'||!Number.isInteger(rating)||rating<1||rating>5) return null;
  const body = normalizeReviewBody(row.body);
  if (!body.ok) return null;
  return {orderId:row.order_id,rating,body:body.value,createdAt:row.created_at||null};
}
module.exports={validateOrderReview,normalizeOrderReview,orderReviewAvailability,normalizeReviewBody};
