'use strict';
function validateOrderReview(order, rating, body, viewerId) {
  if (!order || order.test_mode !== true) return {ok:false,error:'Reviews are currently available only for test-mode orders.'};
  if (!viewerId || order.buyer_id !== viewerId) return {ok:false,error:'Only the buyer can review this order.'};
  if (order.status !== 'delivered') return {ok:false,error:'A review is available after delivery.'};
  const stars=Number(rating);
  if (!Number.isInteger(stars) || stars<1 || stars>5) return {ok:false,error:'Choose a rating from 1 to 5.'};
  const text=String(body||'').trim();
  if(text.length<5||text.length>1000) return {ok:false,error:'Review text must be between 5 and 1,000 characters.'};
  return {ok:true,value:{order_id:order.id,rating:stars,body:text}};
}
function normalizeOrderReview(row) {
  const rating=Number(row?.rating);
  if(!row||typeof row.order_id!=='string'||!Number.isInteger(rating)||rating<1||rating>5) return null;
  return {orderId:row.order_id,rating,body:String(row.body||''),createdAt:row.created_at||null};
}
module.exports={validateOrderReview,normalizeOrderReview};
