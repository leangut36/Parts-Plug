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
