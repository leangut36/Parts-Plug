function normalizeSeller(row) {
  if (!row || typeof row.user_id !== 'string' || !row.user_id) return null;
  const displayName = String(row.display_name || '').trim();
  if (!displayName) return null;
  const method = ['shipping','pickup','both'].includes(row.fulfillment_method) ? row.fulfillment_method : 'shipping';
  const days = Number(row.handling_days);
  return {
    userId: row.user_id,
    displayName,
    bio: String(row.bio || '').trim(),
    specialty: String(row.specialty || '').trim(),
    fulfillmentMethod: method,
    handlingDays: Number.isInteger(days) && days >= 1 && days <= 14 ? days : 3
  };
}

function normalizeSellerSearchText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^\\p{L}\\p{N}]+/gu, ' ')
    .trim()
    .replace(/\\s+/g, ' ');
}

function searchSellers(rows, query, fulfillment = 'all') {
  const tokens = normalizeSellerSearchText(query).split(' ').filter(Boolean);
  const sellers = (Array.isArray(rows) ? rows : []).map(normalizeSeller).filter(Boolean);
  return sellers
    .filter(seller => fulfillment === 'all' || seller.fulfillmentMethod === fulfillment || (fulfillment === 'shipping' && seller.fulfillmentMethod === 'both') || (fulfillment === 'pickup' && seller.fulfillmentMethod === 'both'))
    .filter(seller => {
      if (!tokens.length) return true;
      const searchable = normalizeSellerSearchText([seller.displayName, seller.bio, seller.specialty, seller.fulfillmentMethod].join(' '));
      return tokens.every(token => searchable.includes(token));
    })
    .sort((a,b) => a.displayName.localeCompare(b.displayName));
}

function toggleFollowed(ids, sellerId) {
  const current = Array.isArray(ids) ? ids : [];
  return current.includes(sellerId) ? current.filter(id => id !== sellerId) : [...current, sellerId];
}

module.exports = { normalizeSeller, normalizeSellerSearchText, searchSellers, toggleFollowed };
