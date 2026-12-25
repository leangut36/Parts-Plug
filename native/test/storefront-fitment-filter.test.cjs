'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeVehicleFitment, filterStorefrontByFitment } = require('../lib/storefront-fitment-filter');
const rows = [
 {id:'1',title:'Charge pipe',fitment:'BMW X3 M40i G01'},
 {id:'2',title:'Wheel',fitment:'BMW G20 3 Series'},
 {id:'3',title:'Intake',fitment:'Honda Civic Si'},
 {id:'4',title:'Universal clamp',fitment:''},
 {id:'5',title:'Unknown fitment',fitment:null}
];
test('normalizes case, accents and punctuation',()=>{assert.equal(normalizeVehicleFitment(' BMW—X3 M40i '),'bmw x3 m40i');assert.equal(normalizeVehicleFitment('Café'),'cafe');});
test('requires every vehicle term in declared fitment',()=>{assert.deepEqual(filterStorefrontByFitment(rows,'x3 m40i').map(x=>x.id),['1']);assert.deepEqual(filterStorefrontByFitment(rows,'bmw series').map(x=>x.id),['2']);});
test('does not match vehicle names found only in title or brand',()=>{assert.deepEqual(filterStorefrontByFitment([{id:'a',title:'BMW X3 wheel',brand:'BMW',fitment:''}],'BMW X3'),[]);});
test('does not treat missing fitment as a confirmed match',()=>{assert.deepEqual(filterStorefrontByFitment(rows,'civic').map(x=>x.id),['3']);});
test('empty query returns a copy',()=>{const result=filterStorefrontByFitment(rows,' ');assert.deepEqual(result,rows);assert.notEqual(result,rows);});
test('handles malformed collections and rows',()=>{assert.deepEqual(filterStorefrontByFitment(null,'bmw'),[]);assert.deepEqual(filterStorefrontByFitment([null,'BMW',{fitment:'BMW G01'}],'bmw'),[{fitment:'BMW G01'}]);});
test('does not mutate listing data',()=>{const input=[{id:'a',fitment:'BMW X3'}];const before=JSON.stringify(input);filterStorefrontByFitment(input,'bmw');assert.equal(JSON.stringify(input),before);});

test('requires whole vehicle tokens and avoids partial numeric or model matches',()=>{
 const candidates=[{id:'exact',fitment:'BMW 328i E90'},{id:'partial',fitment:'BMW 1328i E90'},{id:'model',fitment:'BMW X3 M40i'}];
 assert.deepEqual(filterStorefrontByFitment(candidates,'328i').map(x=>x.id),['exact']);
 assert.deepEqual(filterStorefrontByFitment(candidates,'x3').map(x=>x.id),['model']);
});
