const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeInventory, normalizeInventoryRow } = require('../lib/inventory');

test('summarizes available and sold inventory without counting sold value', () => {
  assert.deepEqual(summarizeInventory([{price:100,sold:false},{price:40,sold:true},{price:25,sold:false}]), {total:3,active:2,sold:1,activeValue:125});
});
test('handles empty and malformed collections safely', () => {
  assert.deepEqual(summarizeInventory(null), {total:0,active:0,sold:0,activeValue:0});
});
test('normalizes a valid listing and safe price', () => {
  assert.deepEqual(normalizeInventoryRow({id:'abc',title:' Part ',price:'12.5',sold:false}), {id:'abc',title:'Part',price:12.5,sold:false,brand:'',category:'',fitment:'',condition:''});
});
test('rejects rows without stable identity or title', () => {
  assert.equal(normalizeInventoryRow({title:'Part'}), null);
  assert.equal(normalizeInventoryRow({id:'abc',title:4}), null);
});
