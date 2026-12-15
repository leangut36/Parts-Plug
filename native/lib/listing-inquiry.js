const MAX_MESSAGE_LENGTH = 2000;

function buildListingInquiry(listing, buyerId, body) {
  if (!listing || typeof listing.id !== 'string' || !listing.id.trim()) return { ok:false, error:'This listing is unavailable.' };
  if (typeof listing.sellerId !== 'string' || !listing.sellerId.trim()) return { ok:false, error:'Seller information is unavailable.' };
  if (typeof buyerId !== 'string' || !buyerId.trim()) return { ok:false, error:'Sign in before contacting a seller.' };
  if (listing.sellerId === buyerId) return { ok:false, error:'You cannot message yourself about your own listing.' };
  const message = String(body ?? '').trim();
  if (!message) return { ok:false, error:'Write a message before sending.' };
  if (message.length > MAX_MESSAGE_LENGTH) return { ok:false, error:'Messages must be 2,000 characters or fewer.' };
  return { ok:true, value:{ listing_id:listing.id, buyer:buyerId, body:message } };
}

function listingConversation(listing, buyerId) {
  if (!listing || !listing.id || !listing.sellerId || !buyerId || listing.sellerId === buyerId) return null;
  return { key:listing.id+':'+buyerId, listing_id:listing.id, buyer:buyerId, title:listing.title || 'PartsPlug listing' };
}

module.exports = { buildListingInquiry, listingConversation, MAX_MESSAGE_LENGTH };
