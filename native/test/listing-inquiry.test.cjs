const test = require('node:test');
const assert = require('node:assert/strict');
const { buildListingInquiry, listingConversation } = require('../lib/listing-inquiry');

const listing = { id:'listing-1', sellerId:'seller-1', title:'B58 intake' };

test('builds a buyer inquiry tied to the listing and buyer', () => {
  assert.deepEqual(buildListingInquiry(listing,'buyer-1',' Is this available? '), {
    ok:true,value:{listing_id:'listing-1',buyer:'buyer-1',body:'Is this available?'}
  });
});
test('rejects a seller messaging their own listing', () => assert.equal(buildListingInquiry(listing,'seller-1','Hello').ok,false));
test('rejects missing listing, seller or buyer identity', () => {
  assert.equal(buildListingInquiry(null,'buyer-1','Hello').ok,false);
  assert.equal(buildListingInquiry({id:'x'},'buyer-1','Hello').ok,false);
  assert.equal(buildListingInquiry(listing,'','Hello').ok,false);
});
test('rejects blank and oversized inquiries', () => {
  assert.equal(buildListingInquiry(listing,'buyer-1','  ').ok,false);
  assert.equal(buildListingInquiry(listing,'buyer-1','x'.repeat(2001)).ok,false);
});
test('creates a stable listing and buyer conversation key', () => {
  assert.equal(listingConversation(listing,'buyer-1').key,'listing-1:buyer-1');
  assert.equal(listingConversation(listing,'seller-1'),null);
});
