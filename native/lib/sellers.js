const { isSellerAvatarPath } = require('./seller-avatar');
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
    avatarPath: isSellerAvatarPath(row.avatar_path, row.user_id) ? row.avatar_path : '',
    fulfillmentMethod: method,
    handlingDays: Number.isInteger(days) && days >= 1 && days <= 14 ? days : 3
  };
}

function normalizeSellerSearchText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function sellerSearchRank(seller, query) {
  const name = normalizeSellerSearchText(seller.displayName);
  const specialty = normalizeSellerSearchText(seller.specialty);
  const bio = normalizeSellerSearchText(seller.bio);
  const tokens = normalizeSellerSearchText(query).split(' ').filter(Boolean);
  if (!tokens.length) return 0;
  if (name === tokens.join(' ')) return 0;

  // Score each query token against the strongest profile field match.
  // This keeps multi-word searches relevant even when terms span fields.
  return tokens.reduce((total, token) => {
    let rank = 5;
    if (name.split(' ').includes(token)) rank = 0;
    else if (name.startsWith(token)) rank = 1;
    else if (name.includes(token)) rank = 2;
    else if (specialty.includes(token)) rank = 3;
    else if (bio.includes(token)) rank = 4;
    return total + rank;
  }, 0);
}

function searchSellers(rows, query, fulfillment = 'all') {
  const normalizedQuery = normalizeSellerSearchText(query);
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const sellers = (Array.isArray(rows) ? rows : []).map(normalizeSeller).filter(Boolean);
  return sellers
    .filter(seller => fulfillment === 'all' || seller.fulfillmentMethod === fulfillment || (fulfillment === 'shipping' && seller.fulfillmentMethod === 'both') || (fulfillment === 'pickup' && seller.fulfillmentMethod === 'both'))
    .filter(seller => {
      if (!tokens.length) return true;
      const searchable = normalizeSellerSearchText([seller.displayName, seller.bio, seller.specialty, seller.fulfillmentMethod].join(' '));
      return tokens.every(token => searchable.includes(token));
    })
    .sort((a,b) => sellerSearchRank(a, normalizedQuery) - sellerSearchRank(b, normalizedQuery) || a.displayName.localeCompare(b.displayName) || a.userId.localeCompare(b.userId));
}

function toggleFollowed(ids, sellerId) {
  const current = Array.isArray(ids) ? ids : [];
  return current.includes(sellerId) ? current.filter(id => id !== sellerId) : [...current, sellerId];
}

module.exports = { normalizeSeller, normalizeSellerSearchText, sellerSearchRank, searchSellers, toggleFollowed };
