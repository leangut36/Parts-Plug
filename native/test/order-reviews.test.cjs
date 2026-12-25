'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {validateOrderReview,normalizeOrderReview,normalizeReviewBody,orderReviewAvailability}=require('../lib/order-reviews');
const order={id:'o1',buyer_id:'b1',status:'delivered',test_mode:true};
test('buyer can review delivered test order',()=>{const r=validateOrderReview(order,5,'Arrived safely and matched the listing.','b1');assert.equal(r.ok,true);assert.equal(r.value.rating,5);});
test('blocks seller and unrelated reviewers',()=>{assert.equal(validateOrderReview(order,5,'A useful review text','s1').ok,false);assert.equal(validateOrderReview(order,5,'A useful review text','x').ok,false);});
test('blocks non-test and undelivered orders',()=>{assert.equal(validateOrderReview({...order,test_mode:false},5,'A useful review text','b1').ok,false);assert.equal(validateOrderReview({...order,status:'shipped'},5,'A useful review text','b1').ok,false);});
test('enforces rating and text boundaries',()=>{assert.equal(validateOrderReview(order,0,'A useful review text','b1').ok,false);assert.equal(validateOrderReview(order,6,'A useful review text','b1').ok,false);assert.equal(validateOrderReview(order,4,'tiny','b1').ok,false);assert.equal(validateOrderReview(order,4,'x'.repeat(1001),'b1').ok,false);});
test('normalizes only valid persisted ratings',()=>{assert.equal(normalizeOrderReview({order_id:'o1',rating:4,body:'Good review'}).rating,4);assert.equal(normalizeOrderReview({order_id:'o1',rating:8}),null);});
test('review availability unlocks only for delivered test-order buyer',()=>{assert.equal(orderReviewAvailability(order,[],'b1').eligible,true);assert.equal(orderReviewAvailability({...order,status:'shipped'},[],'b1').eligible,false);assert.equal(orderReviewAvailability(order,[],'s1').eligible,false);assert.equal(orderReviewAvailability({...order,test_mode:false},[],'b1').eligible,false);});
test('review availability prevents a second review for the same order',()=>{const state=orderReviewAvailability(order,[{orderId:'o1'}],'b1');assert.equal(state.eligible,false);assert.equal(state.reviewed,true);});
test('duplicate review detection accepts raw Supabase snake_case rows',()=>{const state=orderReviewAvailability(order,[{order_id:'o1',rating:5}], 'b1');assert.equal(state.eligible,false);assert.equal(state.reviewed,true);});
test('duplicate review detection ignores unrelated and malformed rows',()=>{assert.equal(orderReviewAvailability(order,[null,{}, {order_id:'other'}],'b1').eligible,true);});
test('review text collapses whitespace and normalizes Unicode NFC',()=>{const result=validateOrderReview(order,5,'  Great   fitment\n and delivery  ','b1');assert.equal(result.ok,true);assert.equal(result.value.body,'Great fitment and delivery');assert.equal(normalizeReviewBody('Cafe\u0301 parts').value,'Café parts');});
test('review text rejects invisible control characters',()=>{assert.equal(validateOrderReview(order,5,'Great\u200B review','b1').ok,false);assert.equal(validateOrderReview(order,5,'Great\u0007 review','b1').ok,false);});
test('persisted review normalization rejects malformed text',()=>{assert.equal(normalizeOrderReview({order_id:'o1',rating:5,body:'bad\u200Btext'}),null);assert.equal(normalizeOrderReview({order_id:'o1',rating:5,body:'  Great   part  '}).body,'Great part');});

test('review remains locked while the same order has an open dispute',()=>{ 
  const state=orderReviewAvailability(order,[],'b1',[{orderId:'o1',status:'open'}]);
  assert.equal(state.eligible,false); assert.equal(state.disputed,true);
});
test('review remains locked while a dispute is being reviewed',()=>{ 
  const state=orderReviewAvailability(order,[],'b1',[{order_id:'o1',status:'reviewing'}]);
  assert.equal(state.eligible,false); assert.equal(state.disputed,true);
});
test('review unlocks after dispute is resolved or declined',()=>{ 
  for (const status of ['resolved','declined']) {
    const state=orderReviewAvailability(order,[],'b1',[{orderId:'o1',status}]);
    assert.equal(state.eligible,true);
  }
});
test('disputes on other orders and malformed rows do not block reviews',()=>{ 
  const state=orderReviewAvailability(order,[],'b1',[null,{}, {orderId:'other',status:'open'}]);
  assert.equal(state.eligible,true);
});
