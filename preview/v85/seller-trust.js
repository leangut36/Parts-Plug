(function(root){
 'use strict';
 function ratingLabel(row){
  if(!row)return null;
  const count=Number(row.review_count),rating=Number(row.average_rating);
  if(!Number.isInteger(count)||count<3||!Number.isFinite(rating)||rating<1||rating>5)return null;
  return 'Demo buyer rating · '+rating.toFixed(1)+'/5 · '+count+' test orders';
 }
 function fulfillmentLabel(profile){
  if(!profile)return null;
  const method=profile.fulfillment_method;
  const days=Number(profile.handling_days);
  if(!['shipping','pickup','both'].includes(method)||!Number.isInteger(days)||days<1||days>14)return null;
  const methods={shipping:'Ships orders',pickup:'Local pickup',both:'Shipping and local pickup'};
  return methods[method]+' · '+days+' handling day'+(days===1?'':'s');
 }
 root.PartsPlugSellerTrust=Object.freeze({ratingLabel,fulfillmentLabel});
})(typeof window!=='undefined'?window:globalThis);
