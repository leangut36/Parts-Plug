const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeStorefrontInventory } = require('../lib/storefront-inventory');

test('summarizes only valid unsold storefront inventory', () => {
  const result = summarizeStorefrontInventory([
    { title: 'B58 charge pipe', price: '125', category: 'Engine' },
    { title: 'M Sport wheels', price: 800, category: 'Wheels' },
    { title: 'Sold turbo', price: 300, category: 'Engine', sold: true },
    { title: '  ', price: 10, category: 'Other' }
  ]);
  assert.equal(result.activeCount, 2);
  assert.equal(result.pricedCount, 2);
  assert.equal(result.lowestPrice, 125);
  assert.equal(result.highestPrice, 800);
  assert.deepEqual(result.categories, ['Engine', 'Wheels']);
});

test('empty storefront has null price bounds and no categories', () => {
  assert.deepEqual(summarizeStorefrontInventory([]), {
    activeCount: 0, pricedCount: 0, lowestPrice: null, highestPrice: null, categories: []
  });
});

test('ignores invalid prices without dropping active listings', () => {
  const result = summarizeStorefrontInventory([{ title: 'Part listing', price: 'call for price', category: 'Parts' }]);
  assert.equal(result.activeCount, 1);
  assert.equal(result.pricedCount, 0);
  assert.equal(result.lowestPrice, null);
  assert.deepEqual(result.categories, ['Parts']);
});
