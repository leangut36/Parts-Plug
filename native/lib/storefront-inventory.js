'use strict';
function isActiveListing(item) {
  if (!item || typeof item !== 'object' || item.sold === true || String(item.sold).toLowerCase() === 'true') return false;
  return String(item.title || '').trim().length >= 3;
}
function summarizeStorefrontInventory(listings) {
  const rows = Array.isArray(listings) ? listings.filter(isActiveListing) : [];
  const prices = rows.map(item => Number(item.price)).filter(value => Number.isFinite(value) && value > 0);
  const categories = [...new Set(rows.map(item => String(item.category || '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b));
  const fitmentCount = rows.filter(item => typeof item.fitment === 'string' && item.fitment.trim().length > 0).length;
  const photoCount = rows.filter(item => typeof item.photo_path === 'string' && item.photo_path.trim().length > 0).length;
  const conditionCounts = {};
  for (const item of rows) { const condition = String(item.condition || '').trim(); if (condition) conditionCounts[condition] = (conditionCounts[condition] || 0) + 1; }
  const conditionBreakdown = Object.entries(conditionCounts).map(([condition,count]) => ({condition,count})).sort((a,b) => b.count-a.count || a.condition.localeCompare(b.condition));
  const percent = count => rows.length ? Math.round(count / rows.length * 100) : 0;
  return {activeCount:rows.length,pricedCount:prices.length,lowestPrice:prices.length?Math.min(...prices):null,highestPrice:prices.length?Math.max(...prices):null,categories,fitmentCount,fitmentPercent:percent(fitmentCount),photoCount,photoPercent:percent(photoCount),conditionBreakdown};
}
module.exports = { summarizeStorefrontInventory };
