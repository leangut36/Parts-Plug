const test = require('node:test');
const assert = require('node:assert/strict');
const { sellerListingQuality } = require('../lib/seller-listing-quality');

test('identifies missing fitment, brand, condition and photo on active listings', () => {
  const result = sellerListingQuality([{ title: 'Part', sold: false }]);
  assert.deepEqual(result.recommendations.map(item => item.key), ['fitment', 'brand', 'condition', 'photo']);
  assert.equal(result.totalOpportunities, 4);
});
test('does not recommend details for sold listings', () => {
  const result = sellerListingQuality([{ sold: true }]);
  assert.equal(result.activeListings, 0);
  assert.deepEqual(result.recommendations, []);
});
test('counts each missing field across multiple active listings', () => {
  const result = sellerListingQuality([
    { sold: false, fitment: '2018 BMW X3', brand: 'OEM', condition: 'Used', photo_path: 'a.jpg' },
    { sold: false, fitment: '', brand: 'Mishimoto', condition: '', photo_path: 'b.jpg' }
  ]);
  assert.deepEqual(result.recommendations, [
    { key: 'fitment', label: 'Add vehicle fitment', affected: 1 },
    { key: 'condition', label: 'Specify part condition', affected: 1 }
  ]);
});
test('returns a complete state when active listings include all recommended details', () => {
  const result = sellerListingQuality([{ sold: false, fitment: 'BMW X3', brand: 'OEM', condition: 'New', photo_path: 'part.jpg' }]);
  assert.equal(result.totalOpportunities, 0);
  assert.equal(result.completionPercent, 100);
  assert.match(result.headline, /recommended details/);
});
test('handles empty and malformed inventory safely', () => {
  assert.equal(sellerListingQuality(null).activeListings, 0);
  assert.equal(sellerListingQuality([null, {}, { sold: true }]).activeListings, 1);
});
test('calculates per-listing completeness and the next best action', () => {
  const result = sellerListingQuality([
    { id: 'a', title: 'Charge pipe', fitment: 'BMW X3', brand: 'OEM', condition: 'Used', photo_path: 'a.jpg' },
    { id: 'b', title: 'Intake', brand: 'FTP' }
  ]);
  assert.equal(result.completionPercent, 63);
  assert.equal(result.completeListings, 1);
  assert.equal(result.needsWorkListings, 1);
  assert.deepEqual(result.listingScores[1].missing, ['fitment', 'condition', 'photo']);
  assert.equal(result.listingScores[1].nextAction, 'Add vehicle fitment');
});
test('does not mutate the seller inventory', () => {
  const inventory = [{ id: 'x', sold: false, title: 'Part' }];
  const before = JSON.stringify(inventory);
  sellerListingQuality(inventory);
  assert.equal(JSON.stringify(inventory), before);
});
