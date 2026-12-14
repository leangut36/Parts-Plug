'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const context={};
vm.runInNewContext(fs.readFileSync('preview/v85/seller-trust.js','utf8'),context);
const api=context.PartsPlugSellerTrust;
test('does not publish a demo rating before three completed test orders',()=>{
 assert.equal(api.ratingLabel({review_count:2,average_rating:5}),null);
 assert.equal(api.ratingLabel(null),null);
});
test('labels aggregate scores explicitly as demo/test-order ratings',()=>{
 assert.equal(api.ratingLabel({review_count:3,average_rating:4.8}),'Demo buyer rating · 4.8/5 · 3 test orders');
});
test('rejects invalid rating aggregates',()=>{
 for(const row of [{review_count:3,average_rating:0},{review_count:3,average_rating:5.5},{review_count:3,average_rating:'NaN'},{review_count:3.5,average_rating:4}]) assert.equal(api.ratingLabel(row),null);
});
test('shows only valid seller fulfillment expectations',()=>{
 assert.equal(api.fulfillmentLabel({fulfillment_method:'shipping',handling_days:2}),'Ships orders · 2 handling days');
 assert.equal(api.fulfillmentLabel({fulfillment_method:'both',handling_days:1}),'Shipping and local pickup · 1 handling day');
 assert.equal(api.fulfillmentLabel({fulfillment_method:'pickup',handling_days:15}),null);
 assert.equal(api.fulfillmentLabel(null),null);
});
