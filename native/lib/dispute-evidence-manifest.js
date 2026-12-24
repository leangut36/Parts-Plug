'use strict';
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
function buildDisputeEvidenceManifest(evidence, orderId, buyerId, sellerId) {
  if (typeof orderId !== 'string' || !orderId || typeof buyerId !== 'string' || !buyerId || typeof sellerId !== 'string' || !sellerId || buyerId === sellerId) return null;
  const participants = new Set([buyerId, sellerId]);
  const seenPaths = new Set();
  let duplicateCount = 0;
  let rejectedCount = 0;
  const files = [];
  for (const file of Array.isArray(evidence) ? evidence : []) {
    if (!file || file.order_id !== orderId || !participants.has(file.uploader_id)) { rejectedCount++; continue; }
    const mime = typeof file.mime_type === 'string' ? file.mime_type.toLowerCase() : '';
    if (typeof file.object_path !== 'string' || !file.object_path.trim() || !ALLOWED_TYPES.has(mime) || !Number.isSafeInteger(file.size_bytes) || file.size_bytes < 1 || file.size_bytes > MAX_FILE_BYTES) { rejectedCount++; continue; }
    if (seenPaths.has(file.object_path)) { duplicateCount++; continue; }
    seenPaths.add(file.object_path);
    files.push(file);
  }
  const byType = {}; const byRole = { buyer: 0, seller: 0 }; let totalBytes = 0;
  for (const file of files) {
    const mime = file.mime_type.toLowerCase();
    const type = mime.startsWith('image/') ? 'image' : 'pdf';
    byType[type] = (byType[type] || 0) + 1; byRole[file.uploader_id === buyerId ? 'buyer' : 'seller']++; totalBytes += file.size_bytes;
  }
  return {
    count: files.length, rejectedCount, duplicateCount, totalBytes, totalMegabytes: Math.round(totalBytes / 1024 / 1024 * 100) / 100, withinStorageLimit: totalBytes <= MAX_TOTAL_BYTES, byType, byRole,
    files: files.map(file => ({ uploaderRole: file.uploader_id === buyerId ? 'buyer' : 'seller', type: file.mime_type.toLowerCase(), sizeBytes: file.size_bytes, uploadedAt: typeof file.created_at === 'string' && Number.isFinite(Date.parse(file.created_at)) ? new Date(file.created_at).toISOString() : null })).sort((a,b) => (a.uploadedAt || '').localeCompare(b.uploadedAt || ''))
  };
}
module.exports = { MAX_TOTAL_BYTES, MAX_FILE_BYTES, buildDisputeEvidenceManifest };
