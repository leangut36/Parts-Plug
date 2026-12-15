const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSeller, searchSellers, toggleFollowed } = require('../lib/sellers');

test('normalizes public seller profile and clamps invalid handling time to safe default', () => {
  const seller = normalizeSeller({user_id:'u1',display_name:' North Shop ',bio:'BMW parts',specialty:'B58',fulfillment_method:'both',handling_days:4});
  assert.equal(seller.displayName,'North Shop');
  assert.equal(seller.specialty,'B58');
  assert.equal(seller.handlingDays,4);
  assert.equal(normalizeSeller({user_id:'u2',display_name:'Shop',handling_days:99}).handlingDays,3);
});

test('rejects profiles without a valid public identity', () => {
  assert.equal(normalizeSeller(null),null);
  assert.equal(normalizeSeller({user_id:'',display_name:'Shop'}),null);
  assert.equal(normalizeSeller({user_id:'u',display_name:'  '}),null);
});

test('searches shop name, bio and specialty without mutating source', () => {
  const rows=[{user_id:'2',display_name:'Honda House',specialty:'K-series',bio:'OEM parts'},{user_id:'1',display_name:'BMW Lab',specialty:'B58'}];
  assert.deepEqual(searchSellers(rows,'k-series').map(x=>x.userId),['2']);
  assert.deepEqual(searchSellers(rows,'').map(x=>x.userId),['1','2']);
  assert.equal(rows[0].user_id,'2');
});

test('follow toggle adds and removes exactly one seller', () => {
  assert.deepEqual(toggleFollowed([], 'seller-1'),['seller-1']);
  assert.deepEqual(toggleFollowed(['seller-1','seller-2'],'seller-1'),['seller-2']);
});
