'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {validateDispute,validateDisputeNote,normalizeDispute}=require('../lib/disputes');
const order={id:'order-1',buyer_id:'buyer-1',seller_id:'seller-1',status:'shipped',test_mode:true};
test('buyer can open an eligible test order dispute',()=>{const r=validateDispute(order,'damaged','The item arrived damaged.', 'buyer-1');assert.equal(r.ok,true);assert.equal(r.value.order_id,'order-1');});
test('seller and unrelated accounts cannot open buyer disputes',()=>{assert.equal(validateDispute(order,'damaged','The item arrived damaged.','seller-1').ok,false);assert.equal(validateDispute(order,'damaged','The item arrived damaged.','other').ok,false);});
test('live/non-test orders are blocked',()=>{assert.equal(validateDispute({...order,test_mode:false},'other','This is a sufficiently long description.','buyer-1').ok,false);});
test('only eligible order statuses are accepted',()=>{assert.equal(validateDispute({...order,status:'pending'},'other','This is a sufficiently long description.','buyer-1').ok,false);});
test('reason and detail constraints match database checks',()=>{assert.equal(validateDispute(order,'fraud','This is a sufficiently long description.','buyer-1').ok,false);assert.equal(validateDispute(order,'other','short','buyer-1').ok,false);assert.equal(validateDispute(order,'other','x'.repeat(2001),'buyer-1').ok,false);});
test('dispute notes enforce database length boundaries',()=>{assert.equal(validateDisputeNote('A useful response here').ok,true);assert.equal(validateDisputeNote('short').ok,false);assert.equal(validateDisputeNote('x'.repeat(2001)).ok,false);});
test('normalizes supported dispute states only',()=>{assert.equal(normalizeDispute({order_id:'o',status:'open',reason:'damaged'}).status,'open');assert.equal(normalizeDispute({order_id:'o',status:'arbitrary'}),null);});

test('maps validated dispute data to the hardened database RPC contract',()=>{const {disputeRpcArgs}=require('../lib/disputes');const checked=validateDispute(order,'damaged','The item arrived damaged.','buyer-1');assert.deepEqual(disputeRpcArgs(checked.value),{p_order:'order-1',p_reason:'damaged',p_details:'The item arrived damaged.'});assert.equal(disputeRpcArgs(null),null);});

test('blocks a second dispute for an order already in the dispute inbox',()=>{const existing=[{orderId:'order-1',status:'open'}];const result=validateDispute(order,'damaged','The item arrived damaged.','buyer-1',existing);assert.equal(result.ok,false);assert.match(result.error,/already been opened/);});
test('allows a different order when another order has a dispute',()=>{const existing=[{orderId:'another-order',status:'open'}];assert.equal(validateDispute(order,'damaged','The item arrived damaged.','buyer-1',existing).ok,true);});

test('labels dispute responses by the actual order participant',()=>{const {disputeNoteAuthorLabel}=require('../lib/disputes');const order={buyerId:'buyer-1',sellerId:'seller-1'};assert.equal(disputeNoteAuthorLabel({author_id:'buyer-1'},order),'Buyer');assert.equal(disputeNoteAuthorLabel({author_id:'seller-1'},order),'Seller');});
test('does not misattribute unknown or incomplete dispute authors',()=>{const {disputeNoteAuthorLabel}=require('../lib/disputes');const order={buyerId:'buyer-1',sellerId:'seller-1'};assert.equal(disputeNoteAuthorLabel({author_id:'other'},order),'Participant');assert.equal(disputeNoteAuthorLabel(null,order),'Participant');assert.equal(disputeNoteAuthorLabel({author_id:'buyer-1'},null),'Participant');});

test('dispute lifecycle permits only forward moderation transitions',()=>{
 const {validateDisputeTransition}=require('../lib/disputes');
 const d={order_id:'order-1',status:'open'};
 assert.equal(validateDisputeTransition(d,'reviewing','moderator').ok,true);
 assert.equal(validateDisputeTransition({...d,status:'reviewing'},'resolved','admin').ok,true);
 assert.equal(validateDisputeTransition({...d,status:'reviewing'},'declined','moderator').ok,true);
});
test('buyers and sellers cannot change dispute status',()=>{
 const {validateDisputeTransition}=require('../lib/disputes');
 const d={order_id:'order-1',status:'open'};
 assert.equal(validateDisputeTransition(d,'reviewing','buyer').ok,false);
 assert.equal(validateDisputeTransition(d,'reviewing','seller').ok,false);
});
test('terminal disputes cannot be reopened or changed',()=>{
 const {validateDisputeTransition,normalizeDispute}=require('../lib/disputes');
 for (const status of ['resolved','declined']) {
  assert.equal(validateDisputeTransition({order_id:'order-1',status},'open','admin').ok,false);
  const normalized=normalizeDispute({order_id:'order-1',status});
  assert.equal(normalized.isTerminal,true);
  assert.equal(normalized.canRespond,false);
 }
});
