'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sellerTrustLabel } = require('../lib/seller-trust-label');

test('labels high-volume and high-rating feedback without overstating sample size', () => {
  assert.deepEqual(sellerTrustLabel({reviewCount:24,averageRating:4.8}), {
    confidence:'Established feedback', sentiment:'Highly rated', reviewCount:24, averageRating:4.8
  });
});
test('distinguishes small samples from established feedback', () => {
  assert.equal(sellerTrustLabel({reviewCount:2,averageRating:4.9}).confidence,'Early feedback');
  assert.equal(sellerTrustLabel({reviewCount:2,averageRating:4.9}).sentiment,'Promising early feedback');
  assert.equal(sellerTrustLabel({reviewCount:4,averageRating:3.5}).sentiment,'Mixed early feedback');
  assert.equal(sellerTrustLabel({reviewCount:1,averageRating:2}).sentiment,'Limited negative feedback');
  assert.equal(sellerTrustLabel({reviewCount:7,averageRating:4.2}).confidence,'Growing feedback');
  assert.equal(sellerTrustLabel({reviewCount:7,averageRating:4.2}).sentiment,'Well rated');
});
test('labels low ratings honestly and rejects invalid summaries', () => {
  assert.equal(sellerTrustLabel({reviewCount:20,averageRating:2.5}).sentiment,'Needs attention');
  assert.equal(sellerTrustLabel({reviewCount:0,averageRating:5}),null);
  assert.equal(sellerTrustLabel({reviewCount:3,averageRating:7}),null);
});
