'use strict';
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
function buildDisputeEvidenceManifest(evidence, orderId, buyerId, sellerId) {
  if (typeof orderId !== 'string' || !orderId || typeof buyerId !== 'string' || typeof sellerId !== 'string') return null;
  const participants = new Set([buyerId, sellerId]);
  const files = (Array.isArray(evidence) ? evidence : []).filter(file => file && file.order_id === orderId && participants.has(file.uploader_id) && typeof file.object_path === 'string' && file.object_path.trim() && Number.isSafeInteger(file.size_bytes) && file.size_bytes > 0);
  const byType = {}; const byRole = { buyer: 0, seller: 0 }; let totalBytes = 0;
  for (const file of files) {
    const mime = typeof file.mime_type === 'string' ? file.mime_type.toLowerCase() : '';
    const type = mime.startsWith('image/') ? 'image' : mime === 'application/pdf' ? 'pdf' : 'other';
    byType[type] = (byType[type] || 0) + 1; byRole[file.uploader_id === buyerId ? 'buyer' : 'seller']++; totalBytes += file.size_bytes;
  }
  return {
    count: files.length, totalBytes, totalMegabytes: Math.round(totalBytes / 1024 / 1024 * 100) / 100, withinStorageLimit: totalBytes <= MAX_TOTAL_BYTES, byType, byRole,
    files: files.map(file => ({ uploaderRole: file.uploader_id === buyerId ? 'buyer' : 'seller', type: typeof file.mime_type === 'string' ? file.mime_type : 'unknown', sizeBytes: file.size_bytes, uploadedAt: typeof file.created_at === 'string' && Number.isFinite(Date.parse(file.created_at)) ? new Date(file.created_at).toISOString() : null })).sort((a,b) => (a.uploadedAt || '').localeCompare(b.uploadedAt || ''))
  };
}
module.exports = { MAX_TOTAL_BYTES, buildDisputeEvidenceManifest };
