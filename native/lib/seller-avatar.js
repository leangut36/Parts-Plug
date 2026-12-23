const MIME_EXTENSIONS = Object.freeze({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' });
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function sellerAvatarObjectPath(userId, mimeType, timestamp = Date.now()) {
  const id = String(userId ?? '').trim();
  const extension = MIME_EXTENSIONS[String(mimeType ?? '').toLowerCase()];
  const time = Number(timestamp);
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id) || !extension ||
      !Number.isSafeInteger(time) || time < 0) return null;
  return id + '/' + time + '.' + extension;
}

function validateSellerAvatar(asset, userId, timestamp = Date.now()) {
  if (!asset || typeof asset !== 'object') return { ok: false, error: 'Choose an image first.' };
  const mimeType = String(asset.mimeType ?? '').toLowerCase();
  const size = Number(asset.fileSize);
  if (!asset.uri || typeof asset.uri !== 'string') return { ok: false, error: 'The selected image is unavailable.' };
  if (!MIME_EXTENSIONS[mimeType]) return { ok: false, error: 'Use a JPEG, PNG, or WebP image.' };
  if (!Number.isFinite(size) || size <= 0 || size > MAX_AVATAR_BYTES) return { ok: false, error: 'Profile photos must be smaller than 2 MB.' };
  const path = sellerAvatarObjectPath(userId, mimeType, timestamp);
  if (!path) return { ok: false, error: 'The seller account or upload time is invalid.' };
  return { ok: true, value: { path, mimeType, sizeBytes: size } };
}

function isSellerAvatarPath(path, userId) {
  if (typeof path !== 'string' || typeof userId !== 'string') return false;
  const parts = path.split('/');
  return parts.length === 2 && parts[0] === userId &&
    /^[0-9]+\\.(?:jpg|png|webp)$/.test(parts[1]);
}

module.exports = { sellerAvatarObjectPath, validateSellerAvatar, isSellerAvatarPath, MAX_AVATAR_BYTES };
