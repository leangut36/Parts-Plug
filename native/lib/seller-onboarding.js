const SELLER_ONBOARDING_LISTING_SELECT = 'id,title,price,sold,photo_path,photos';

const steps = [
  { key: 'shopName', label: 'Add a shop name', action: 'Choose a recognizable storefront name buyers can search for.', complete: p => String(p?.display_name || '').trim().length >= 2 },
  { key: 'shopStory', label: 'Describe your shop', action: 'Write at least 20 characters about the parts you sell and how you inspect them.', complete: p => String(p?.bio || '').trim().length >= 20 },
  { key: 'specialty', label: 'Choose your specialty', action: 'Name the makes, models, or part categories you know best.', complete: p => String(p?.specialty || '').trim().length >= 2 },
  { key: 'fulfillment', label: 'Set fulfillment and handling', action: 'Choose shipping, pickup, or both, and set a realistic handling time of 1–14 days.', complete: p => ['shipping', 'pickup', 'both'].includes(p?.fulfillment_method) && Number.isInteger(Number(p?.handling_days)) && Number(p?.handling_days) >= 1 && Number(p?.handling_days) <= 14 },
  { key: 'firstListing', label: 'Publish your first priced part', action: 'Create an active listing with a descriptive title and a price greater than zero.', complete: (_p, listings) => listings.some(isLaunchReadyListing) },
  { key: 'listingPhoto', label: 'Add a photo to your first listing', action: 'Upload at least one clear photo showing the actual part and its condition.', complete: (_p, listings) => listings.some(item => isLaunchReadyListing(item) && hasListingPhoto(item)) }
];

function isLaunchReadyListing(item) {
  if (!item || item.sold) return false;
  const title = String(item.title || '').trim();
  const price = Number(item.price);
  return title.length >= 3 && Number.isFinite(price) && price > 0;
}

// A non-empty string is not enough to prove that a listing has a usable image.
// Accept Storage object keys and HTTPS image URLs, but reject unsafe schemes,
// traversal segments, credentials, control characters, and malformed URLs.
function isUsablePhotoReference(value) {
  if (typeof value !== 'string') return false;
  const reference = value.trim();
  if (!reference || reference.length > 2048 || /[\u0000-\u001f\u007f]/.test(reference)) return false;

  if (/^https:\/\//i.test(reference)) {
    try {
      const url = new URL(reference);
      return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
    } catch {
      return false;
    }
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(reference) || reference.startsWith('/') ||
      reference.includes('\\') || /[?#%]/.test(reference)) return false;
  const segments = reference.split('/');
  return segments.every(segment => segment && segment !== '.' && segment !== '..' &&
    /^[A-Za-z0-9._ -]+$/.test(segment));
}

function hasListingPhoto(item) {
  const hasPhoto = photo => typeof photo === 'string'
    ? isUsablePhotoReference(photo)
    : Boolean(photo && typeof photo === 'object' && isUsablePhotoReference(photo.path));
  return isUsablePhotoReference(item?.photo_path) ||
    (Array.isArray(item?.photos) && item.photos.some(hasPhoto));
}

function getSellerOnboardingProgress(profile, listings) {
  const safeProfile = profile && typeof profile === 'object' ? profile : {};
  const safeListings = Array.isArray(listings) ? listings : [];
  const items = steps.map(step => ({
    key: step.key,
    label: step.label,
    action: step.action,
    complete: Boolean(step.complete(safeProfile, safeListings))
  }));
  const completed = items.filter(item => item.complete).length;
  const remainingItems = items.filter(item => !item.complete);
  const nextStep = remainingItems[0] || null;
  const activeListings = safeListings.filter(isLaunchReadyListing).length;

  return {
    items,
    completed,
    total: items.length,
    percent: Math.round((completed / items.length) * 100),
    ready: completed === items.length,
    remainingItems,
    nextStep,
    nextAction: nextStep ? { key: nextStep.key, title: nextStep.label, instruction: nextStep.action } : null,
    activeListings,
    readiness: {
      state: completed === items.length ? 'ready' : 'incomplete',
      headline: completed === items.length ? 'Your storefront is ready for buyers.' : (items.length - completed) + ' launch requirements remaining',
      detail: completed === items.length ? activeListings + ' active priced listing(s) meet the launch checklist.' : nextStep.action,
      blockingKeys: remainingItems.map(item => item.key)
    }
  };
}

module.exports = { getSellerOnboardingProgress, isLaunchReadyListing, hasListingPhoto, isUsablePhotoReference, SELLER_ONBOARDING_LISTING_SELECT };
