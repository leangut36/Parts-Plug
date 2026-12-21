'use strict';

const { validateDisputeEvidence, MAX_EVIDENCE_FILES, MAX_TOTAL_EVIDENCE_BYTES } = require('./dispute-evidence');

const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf'
};

function hasEvidenceSignature(bytes, mimeType) {
  if (!(bytes instanceof ArrayBuffer) || bytes.byteLength < 4) return false;
  const data = new Uint8Array(bytes);
  const starts = (...values) => values.every((value, index) => data[index] === value);
  if (mimeType === 'image/jpeg') return starts(0xff, 0xd8, 0xff);
  if (mimeType === 'image/png') return data.length >= 8 && starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (mimeType === 'image/webp') {
    return data.length >= 12 && starts(0x52, 0x49, 0x46, 0x46) &&
      data[8] === 0x57 && data[9] === 0x45 && data[10] === 0x42 && data[11] === 0x50;
  }
  if (mimeType === 'application/pdf') return starts(0x25, 0x50, 0x44, 0x46, 0x2d);
  return false;
}

async function uploadDisputeEvidence(supabase, assets, orderId, uploaderId, fetchImpl = fetch) {
  if (!supabase?.storage || !supabase?.from) return { ok: false, error: 'Evidence storage is unavailable.' };
  if (!Array.isArray(assets) || assets.length < 1 || assets.length > MAX_EVIDENCE_FILES) {
    return { ok: false, error: 'Choose between 1 and 5 evidence files.' };
  }

  const files = assets.map((asset, index) => ({
    name: 'evidence-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + (index + 1) + '.' + (EXTENSIONS[asset?.mimeType] || 'bin'),
    mimeType: asset?.mimeType,
    sizeBytes: Number.isSafeInteger(asset?.fileSize) && asset.fileSize > 0 ? asset.fileSize : 1
  }));
  const checked = validateDisputeEvidence(files, orderId, uploaderId);
  if (!checked.ok) return checked;

  const uploaded = [];
  try {
    const rows = [];
    let totalBytes = 0;
    for (let index = 0; index < assets.length; index++) {
      const asset = assets[index];
      if (typeof asset.uri !== 'string' || !asset.uri) throw new Error('An evidence file has no readable URI.');
      const response = await fetchImpl(asset.uri);
      if (!response.ok) throw new Error('Could not read evidence file ' + (index + 1) + '.');
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength < 1 || bytes.byteLength > 10 * 1024 * 1024) throw new Error('Each evidence file must be between 1 byte and 10 MB.');
      totalBytes += bytes.byteLength;
      if (totalBytes > MAX_TOTAL_EVIDENCE_BYTES) throw new Error('Combined evidence must not exceed 25 MB.');
      if (Number.isSafeInteger(asset.fileSize) && asset.fileSize > 0 && bytes.byteLength !== asset.fileSize) throw new Error('Evidence file size changed. Please select it again.');
      if (!hasEvidenceSignature(bytes, asset.mimeType)) throw new Error('Evidence file contents do not match the selected file type.');
      const item = checked.value[index];
      const { error: uploadError } = await supabase.storage.from('dispute-evidence')
        .upload(item.objectPath, bytes, { contentType: item.mimeType, upsert: false });
      if (uploadError) throw uploadError;
      uploaded.push(item.objectPath);
      rows.push({ order_id: orderId, uploader_id: uploaderId, object_path: item.objectPath, mime_type: item.mimeType, size_bytes: bytes.byteLength });
    }
    const { error: insertError } = await supabase.from('test_dispute_evidence').insert(rows);
    if (insertError) throw insertError;
    return { ok: true, value: rows };
  } catch (error) {
    if (uploaded.length) {
      try { await supabase.storage.from('dispute-evidence').remove(uploaded); } catch (_) {}
    }
    return { ok: false, error: error?.message || 'Evidence upload failed.' };
  }
}

module.exports = { uploadDisputeEvidence, hasEvidenceSignature };
