const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeShippingPreferences, validateShippingPreferences } = require('../lib/shipping-preferences');
test('normalizes valid carrier and fulfillment flags',()=>{assert.deepEqual(normalizeShippingPreferences({carrier:'FedEx',handling_days:5,domestic_shipping:false,local_pickup:true,freight:true}),{carrier:'FedEx',handlingDays:5,domesticShipping:false,localPickup:true,freight:true});});
test('falls back from invalid persisted preferences',()=>{assert.deepEqual(normalizeShippingPreferences({carrier:'bad',handling_days:99}),{carrier:'USPS',handlingDays:3,domesticShipping:true,localPickup:false,freight:false});});
test('accepts valid shipping preferences and maps database columns',()=>{const r=validateShippingPreferences({carrier:'UPS',handlingDays:2,domesticShipping:true,localPickup:false,freight:false});assert.equal(r.ok,true);assert.deepEqual(r.value,{carrier:'UPS',handling_days:2,domestic_shipping:true,local_pickup:false,freight:false});});
test('rejects unsupported carrier',()=>{assert.equal(validateShippingPreferences({carrier:'Drones',handlingDays:2,domesticShipping:true}).ok,false);});
test('rejects handling outside database constraint',()=>{assert.equal(validateShippingPreferences({carrier:'UPS',handlingDays:15,domesticShipping:true}).ok,false);});
test('requires at least one fulfillment option',()=>{assert.equal(validateShippingPreferences({carrier:'UPS',handlingDays:2}).ok,false);});
