function summarizeStorefrontInventory(listings) {
  const rows = Array.isArray(listings) ? listings.filter(item => item && !item.sold && String(item.title || '').trim().length >= 3) : [];
  const prices = rows.map(item => Number(item.price)).filter(value => Number.isFinite(value) && value > 0);
  const categories = [...new Set(rows.map(item => String(item.category || '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b));
  return {
    activeCount: rows.length,
    pricedCount: prices.length,
    lowestPrice: prices.length ? Math.min(...prices) : null,
    highestPrice: prices.length ? Math.max(...prices) : null,
    categories
  };
}

module.exports = { summarizeStorefrontInventory };
