const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeListing, searchListings } = require('../lib/catalog');
test('normalizes listing identity, text and safe price', () => {
 const item=normalizeListing({id:'1',user_id:'seller',title:' Turbo ',price:'125.50',brand:'BMW',sold:false});
 assert.equal(item.title,'Turbo'); assert.equal(item.price,125.5); assert.equal(item.brand,'BMW');
});
test('rejects malformed listings and invalid prices safely', () => {
 assert.equal(normalizeListing({id:'1',user_id:'u',title:' '}),null);
 assert.equal(normalizeListing({id:'2',user_id:'u',title:'Part',price:'NaN'}).price,null);
});
test('searches across fitment and category and hides sold by default', () => {
 const rows=[
 {id:'1',user_id:'s',title:'Downpipe',category:'Exhaust',fitment:'2018 BMW X3',sold:false},
 {id:'2',user_id:'s',title:'Wheels',category:'Wheels',fitment:'Civic',sold:true}
 ];
 assert.deepEqual(searchListings(rows,'BMW').map(x=>x.id),['1']);
 assert.deepEqual(searchListings(rows,'wheels',true).map(x=>x.id),['2']);
});
test('sorts newest first without mutating the source array', () => {
 const rows=[{id:'a',user_id:'s',title:'A',created_at:'2025-01-01'},{id:'b',user_id:'s',title:'B',created_at:'2026-01-01'}];
 assert.deepEqual(searchListings(rows,'').map(x=>x.id),['b','a']); assert.equal(rows[0].id,'a');
});
const vehicle = { year: 2018, make: 'BMW', model: 'X3', trim: 'M40i', engine: 'B58' };
const fitmentRows = [
 { id:'exact', user_id:'s', title:'Exact kit', fitment:'2016-2020 BMW X3; trim: M40i; engine: B58' },
 { id:'partial', user_id:'s', title:'Base kit', fitment:'2018 BMW X3' },
 { id:'wrong', user_id:'s', title:'Wrong model', fitment:'2018 BMW X5' }
];
test('garage search returns only seller-confirmed trim and engine matches by default', () => {
 const found = searchListings(fitmentRows, '', false, { vehicle });
 assert.deepEqual(found.map(x=>x.id), ['exact']);
 assert.equal(found[0].fitmentConfidence, 'listed');
 assert.match(found[0].fitmentLabel, /seller-listed/);
});
test('buyers can opt into partial matches with an explicit unconfirmed label', () => {
 const found = searchListings(fitmentRows, '', false, { vehicle, includePartial:true });
 assert.deepEqual(found.map(x=>x.id), ['exact','partial']);
 assert.equal(found[1].fitmentConfidence, 'partial');
 assert.match(found[1].fitmentLabel, /not confirmed by seller/);
});
test('garage fitment filtering composes with text search and sold visibility', () => {
 const rows = [...fitmentRows, { id:'sold', user_id:'s', title:'Exact kit sold', fitment:'2018 BMW X3; trim: M40i; engine: B58', sold:true }];
 assert.deepEqual(searchListings(rows, 'kit', false, { vehicle }).map(x=>x.id), ['exact']);
 assert.deepEqual(searchListings(rows, 'kit', true, { vehicle }).map(x=>x.id), ['exact','sold']);
});
