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

test('seller search requires all query terms across profile fields', () => {
  const rows=[{user_id:'1',display_name:'NoVA BMW',specialty:'B58 engine'},{user_id:'2',display_name:'Honda House',specialty:'K-series'}];
  assert.deepEqual(searchSellers(rows,'bmw engine').map(x=>x.userId),['1']);
  assert.deepEqual(searchSellers(rows,'bmw honda').map(x=>x.userId),[]);
});

test('seller search ignores punctuation, accents and case', () => {
  const rows=[{user_id:'1',display_name:'Café-Motors',bio:'BMW parts'}];
  assert.deepEqual(searchSellers(rows,'CAFE motors').map(x=>x.userId),['1']);
});

test('fulfillment filters include sellers offering both methods', () => {
  const rows=[
    {user_id:'1',display_name:'Ship Shop',fulfillment_method:'shipping'},
    {user_id:'2',display_name:'Pickup Shop',fulfillment_method:'pickup'},
    {user_id:'3',display_name:'Flex Shop',fulfillment_method:'both'}
  ];
  assert.deepEqual(searchSellers(rows,'','shipping').map(x=>x.userId),['3','1']);
  assert.deepEqual(searchSellers(rows,'','pickup').map(x=>x.userId),['3','2']);
});

test('seller search ranks exact and prefix shop-name matches before bio matches', () => {
  const rows=[
    {user_id:'bio',display_name:'Parts Outlet',bio:'BMW specialist'},
    {user_id:'prefix',display_name:'BMW Performance'},
    {user_id:'exact',display_name:'BMW'}
  ];
  assert.deepEqual(searchSellers(rows,'BMW').map(x=>x.userId),['exact','prefix','bio']);
});

test('seller search uses stable user id tie-break for identical names', () => {
  const rows=[
    {user_id:'z',display_name:'BMW Parts'},
    {user_id:'a',display_name:'BMW Parts'}
  ];
  assert.deepEqual(searchSellers(rows,'BMW').map(x=>x.userId),['a','z']);
});

test('multi-term seller ranking rewards strong matches across profile fields', () => {
  const rows=[
    {user_id:'weak',display_name:'Parts Outlet',specialty:'BMW',bio:'turbo components'},
    {user_id:'strong',display_name:'BMW Performance',specialty:'turbo systems'}
  ];
  assert.deepEqual(searchSellers(rows,'BMW turbo').map(x=>x.userId),['strong','weak']);
});

test('normalizes only seller-owned avatar object paths', () => {
  const valid='123e4567-e89b-12d3-a456-426614174000/123.jpg';
  const seller=normalizeSeller({user_id:'123e4567-e89b-12d3-a456-426614174000',display_name:'North Shop',avatar_path:valid});
  assert.equal(seller.avatarPath,valid);
  assert.equal(normalizeSeller({user_id:'123e4567-e89b-12d3-a456-426614174000',display_name:'North Shop',avatar_path:'other/123.jpg'}).avatarPath,'');
  assert.equal(normalizeSeller({user_id:'123e4567-e89b-12d3-a456-426614174000',display_name:'North Shop',avatar_path:'javascript:alert(1)'}).avatarPath,'');
});
