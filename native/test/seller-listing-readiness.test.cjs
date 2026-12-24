const test=require('node:test');
const assert=require('node:assert/strict');
const {sellerListingReadiness}=require('../lib/seller-listing-readiness');

test('scores complete buyer-ready listings',()=>{
 const r=sellerListingReadiness([{id:'a',description:'Complete detailed part description here',fitment:'BMW F30',condition:'Used',brand:'Mishimoto',photo_path:'a.jpg'}]);
 assert.equal(r.completenessPercent,100); assert.equal(r.readyCount,1); assert.equal(r.nextAction,null);
});
test('prioritizes the most common missing detail',()=>{
 const r=sellerListingReadiness([{id:'a',description:'short',fitment:'',condition:'Used',brand:'',photo_path:''},{id:'b',description:'short',fitment:'BMW G20',condition:'',brand:'',photo_path:''}]);
 assert.equal(r.listingCount,2); assert.equal(r.needsWorkCount,2); assert.equal(r.nextAction.key,'description'); assert.equal(r.nextAction.affected,2);
});
test('excludes sold, archived and deleted inventory',()=>{
 const r=sellerListingReadiness([{id:'a',sold:true},{id:'b',archived_at:'2026-01-01'},{id:'c',deleted_at:'2026-01-01'}]);
 assert.equal(r.listingCount,0); assert.equal(r.completenessPercent,0);
});
test('accepts extra photo arrays and universal fit without guessing compatibility',()=>{
 const r=sellerListingReadiness([{id:'a',description:'Detailed universal replacement part',fitment:'Universal fit',condition:'New',brand:'OEM',extra_photos:['p.jpg']}]);
 assert.equal(r.readyCount,1);
});
test('handles empty and malformed input',()=>{
 assert.equal(sellerListingReadiness(null).listingCount,0);
 assert.equal(sellerListingReadiness([null,{},'bad']).needsWorkCount,1);
});
test('does not mutate source inventory',()=>{
 const input=[{id:'a',description:'',fitment:'',condition:'',brand:'',photo_path:''}]; const before=JSON.stringify(input);
 sellerListingReadiness(input); assert.equal(JSON.stringify(input),before);
});
