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
function searchSellers(rows, query) {
  const q = String(query || '').trim().toLocaleLowerCase();
  return (Array.isArray(rows) ? rows : []).map(normalizeSeller).filter(Boolean)
    .filter(seller => !q || [seller.displayName,seller.bio,seller.specialty,seller.fulfillmentMethod].join(' ').toLocaleLowerCase().includes(q))
    .sort((a,b) => a.displayName.localeCompare(b.displayName));
}
function toggleFollowed(ids, sellerId) {
  const current = Array.isArray(ids) ? ids : [];
  return current.includes(sellerId) ? current.filter(id => id !== sellerId) : [...current, sellerId];
}
module.exports = { normalizeSeller, searchSellers, toggleFollowed };
