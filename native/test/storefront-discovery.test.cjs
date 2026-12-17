'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { storefrontCategories, discoverStorefrontListings } = require('../lib/storefront-discovery');
const rows = [
  {id:'a',title:'Brake rotor',category:'Brakes',price:80,created_at:'2026-12-01T00:00:00Z'},
  {id:'b',title:'Intake pipe',category:'Engine',price:120,created_at:'2026-12-03T00:00:00Z'},
  {id:'c',title:'Brake pads',category:'Brakes',price:40,created_at:'2026-12-02T00:00:00Z'},
  {id:'d',title:'Sold wheel',category:'Wheels',price:50,sold:true,created_at:'2026-12-04T00:00:00Z'}
];
test('lists unique categories from active inventory only', () => assert.deepEqual(storefrontCategories(rows), ['Brakes','Engine']));
test('filters storefront inventory by exact category', () => assert.deepEqual(discoverStorefrontListings(rows,{category:'Brakes'}).map(x=>x.id), ['c','a']));
test('sorts valid prices low-to-high and high-to-low', () => {
  assert.deepEqual(discoverStorefrontListings(rows,{sort:'price_low'}).map(x=>x.id), ['c','a','b']);
  assert.deepEqual(discoverStorefrontListings(rows,{sort:'price_high'}).map(x=>x.id), ['b','a','c']);
});
test('excludes sold and malformed listings and defaults to newest', () => assert.deepEqual(discoverStorefrontListings([...rows,{id:'x',title:'  '}]).map(x=>x.id), ['b','c','a']));
