const steps = [
  { key: 'shopName', label: 'Add a shop name', complete: p => String(p?.display_name || '').trim().length >= 2 },
  { key: 'shopStory', label: 'Describe your shop', complete: p => String(p?.bio || '').trim().length >= 20 },
  { key: 'specialty', label: 'Choose your specialty', complete: p => String(p?.specialty || '').trim().length >= 2 },
  { key: 'fulfillment', label: 'Set fulfillment and handling', complete: p => ['shipping', 'pickup', 'both'].includes(p?.fulfillment_method) && Number.isInteger(Number(p?.handling_days)) && Number(p.handling_days) >= 1 && Number(p.handling_days) <= 14 },
  { key: 'firstListing', label: 'Publish your first part', complete: (_p, listings) => Array.isArray(listings) && listings.some(item => item && !item.sold && String(item.title || '').trim().length >= 3) },
  { key: 'listingPhoto', label: 'Add a photo to your first listing', complete: (_p, listings) => Array.isArray(listings) && listings.some(item => item && !item.sold && String(item.title || '').trim().length >= 3 && (String(item.photo_path || '').trim() || (Array.isArray(item.photos) && item.photos.some(photo => String(photo?.path || photo || '').trim())))) }
];

function getSellerOnboardingProgress(profile, listings) {
  const items = steps.map(step => ({ key: step.key, label: step.label, complete: Boolean(step.complete(profile || {}, listings || [])) }));
  const completed = items.filter(item => item.complete).length;
  const remainingItems = items.filter(item => !item.complete);\n  const nextStep = remainingItems[0] || null;\n  const activeListings = (listings || []).filter(item => item && !item.sold && String(item.title || '').trim().length >= 3).length;\n  return { items, completed, total: items.length, percent: Math.round((completed / items.length) * 100), ready: completed === items.length, remainingItems, nextStep, activeListings };
}

module.exports = { getSellerOnboardingProgress };
