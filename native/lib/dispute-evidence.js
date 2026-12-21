'use strict';

const MAX_EVIDENCE_FILES = 5;
const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_EVIDENCE_BYTES = 25 * 1024 * 1024;
const ALLOWED_EVIDENCE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_FILENAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;

function validateDisputeEvidence(files, orderId, uploaderId) {
  if (!UUID.test(String(orderId || '')) || !UUID.test(String(uploaderId || ''))) {
    return { ok: false, error: 'A valid order and signed-in user are required.' };
  }
  if (!Array.isArray(files) || files.length < 1 || files.length > MAX_EVIDENCE_FILES) {
    return { ok: false, error: 'Attach between 1 and 5 evidence files.' };
  }
  const seen = new Set();
  const evidence = [];
  let totalBytes = 0;
  for (const file of files) {
    if (!file || typeof file.name !== 'string' || !SAFE_FILENAME.test(file.name) ||
        file.name === '.' || file.name === '..') {
      return { ok: false, error: 'Evidence filenames must be simple and contain no path segments.' };
    }
    if (!ALLOWED_EVIDENCE_TYPES.has(file.mimeType)) {
      return { ok: false, error: 'Evidence must be a JPEG, PNG, WebP image or PDF.' };
    }
    if (!Number.isSafeInteger(file.sizeBytes) || file.sizeBytes < 1 || file.sizeBytes > MAX_EVIDENCE_BYTES) {
      return { ok: false, error: 'Each evidence file must be between 1 byte and 10 MB.' };
    }
    if (seen.has(file.name)) return { ok: false, error: 'Evidence filenames must be unique.' };
    totalBytes += file.sizeBytes;
    if (totalBytes > MAX_TOTAL_EVIDENCE_BYTES) return { ok: false, error: 'Combined evidence must not exceed 25 MB.' };
    seen.add(file.name);
    evidence.push({
      objectPath: orderId + '/' + uploaderId + '/' + file.name,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes
    });
  }
  return { ok: true, value: evidence };
}

module.exports = {
  MAX_EVIDENCE_FILES,
  MAX_EVIDENCE_BYTES,
  MAX_TOTAL_EVIDENCE_BYTES,
  ALLOWED_EVIDENCE_TYPES,
  validateDisputeEvidence
};
