function normalizeListing(row) {
  if (!row || typeof row.id !== 'string' || typeof row.user_id !== 'string') return null;
  const title = String(row.title || '').trim();
  if (!title) return null;
  const price = Number(row.price);
  return {
    id: row.id, sellerId: row.user_id, title,
    brand: String(row.brand || '').trim(),
    category: String(row.category || '').trim(),
    fitment: String(row.fitment || '').trim(),
    condition: String(row.condition || '').trim(),
    description: String(row.description || '').trim(),
    price: Number.isFinite(price) && price >= 0 ? price : null,
    sold: row.sold === true,
    photoPath: typeof row.photo_path === 'string' ? row.photo_path : null,
    createdAt: row.created_at || null
  };
}
function searchListings(rows, query, includeSold = false) {
  const q = String(query || '').trim().toLocaleLowerCase();
  return (Array.isArray(rows) ? rows : []).map(normalizeListing).filter(Boolean)
    .filter(item => includeSold || !item.sold)
    .filter(item => !q || [item.title,item.brand,item.category,item.fitment,item.condition,item.description].join(' ').toLocaleLowerCase().includes(q))
    .sort((a,b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0));
}
module.exports = { normalizeListing, searchListings };
