'use strict';

function isSafeListingPhotoPath(value) {
  if (typeof value !== 'string') return false;
  const path = value.trim();
  if (!path || path.length > 1024 || /[\\u0000-\\u001f\\u007f]/.test(path) ||
      path.startsWith('/') || path.includes('\\\\') || /[?#%]/.test(path) ||
      /^[a-z][a-z0-9+.-]*:/i.test(path)) return false;
  return path.split('/').every(segment => segment && segment !== '.' && segment !== '..' && /^[A-Za-z0-9._ -]+$/.test(segment));
}

function storefrontListingPhotoUrl(supabase, photoPath) {
  if (!supabase || typeof supabase.storage?.from !== 'function' || !isSafeListingPhotoPath(photoPath)) return null;
  try {
    const result = supabase.storage.from('listing-photos').getPublicUrl(photoPath.trim());
    const url = result?.data?.publicUrl;
    if (typeof url !== 'string') return null;
    const parsed = new URL(url);
    return ['https:', 'http:'].includes(parsed.protocol) && parsed.hostname && !parsed.username && !parsed.password ? url : null;
  } catch {
    return null;
  }
}

function storefrontListingPhotoLabel(title) {
  const clean = String(title ?? '').replace(/[\\u0000-\\u001f\\u007f]/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 80);
  return clean ? `${clean} listing photo` : 'Part listing photo';
}

module.exports = { isSafeListingPhotoPath, storefrontListingPhotoUrl, storefrontListingPhotoLabel };
