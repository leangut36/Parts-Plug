'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeStorefrontSearch, searchStorefrontListings } = require('../lib/storefront-search');

const listings = [
  { id: '1', title: 'B58 Charge Pipe', brand: 'FTP', category: 'Engine', fitment: 'BMW X3 M40i', condition: 'New' },
  { id: '2', title: 'M Sport Wheel', brand: 'BMW', category: 'Wheels', fitment: 'G01 X3', condition: 'Used' },
  { id: '3', title: 'Civic Si Intake', brand: 'PRL', category: 'Intake', fitment: 'Honda Civic Si', condition: 'New' }
];

test('normalizes accents, punctuation and case', () => {
  assert.equal(normalizeStorefrontSearch('  BMW—M40i! '), 'bmw m40i');
  assert.equal(normalizeStorefrontSearch('Café'), 'cafe');
});

test('empty query returns a copy of all listings', () => {
  const result = searchStorefrontListings(listings, '   ');
  assert.deepEqual(result, listings);
  assert.notEqual(result, listings);
});

test('matches across title, brand, category and fitment', () => {
  assert.deepEqual(searchStorefrontListings(listings, 'BMW engine').map(x => x.id), ['1']);
  assert.deepEqual(searchStorefrontListings(listings, 'Honda intake').map(x => x.id), ['3']);
});

test('requires every query term, independent of order', () => {
  assert.deepEqual(searchStorefrontListings(listings, 'x3 b58').map(x => x.id), ['1']);
  assert.deepEqual(searchStorefrontListings(listings, 'b58 civic'), []);
});

test('does not match hidden fields or coerce arbitrary values', () => {
  const rows = [{ id: 'x', title: 'Wheel', private_note: 'secret engine', brand: 123 }];
  assert.deepEqual(searchStorefrontListings(rows, 'secret'), []);
  assert.deepEqual(searchStorefrontListings(rows, 'wheel').map(x => x.id), ['x']);
});

test('handles malformed collection inputs safely', () => {
  assert.deepEqual(searchStorefrontListings(null, 'wheel'), []);
  assert.deepEqual(searchStorefrontListings([null, 'wheel', { title: 'Wheel' }], 'wheel'), [{ title: 'Wheel' }]);
});
