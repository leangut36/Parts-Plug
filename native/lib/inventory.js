function summarizeInventory(rows) {
  const items = Array.isArray(rows) ? rows : [];
  const active = items.filter(item => item && item.sold !== true);
  const sold = items.length - active.length;
  const value = active.reduce((sum, item) => {
    const price = Number(item.price);
    return sum + (Number.isFinite(price) && price >= 0 ? price : 0);
  }, 0);
  return { total: items.length, active: active.length, sold, activeValue: Number(value.toFixed(2)) };
}

function normalizeInventoryRow(row) {
  if (!row || typeof row.id !== 'string' || typeof row.title !== 'string') return null;
  const price = Number(row.price);
  return {
    id: row.id,
    title: row.title.trim(),
    price: Number.isFinite(price) && price >= 0 ? price : 0,
    sold: row.sold === true,
    brand: String(row.brand || ''),
    category: String(row.category || ''),
    fitment: String(row.fitment || ''),
    condition: String(row.condition || '')
  };
}

module.exports = { summarizeInventory, normalizeInventoryRow };
