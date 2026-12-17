'use strict';

const { validateDisputeEvidence, MAX_EVIDENCE_FILES } = require('./dispute-evidence');

const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf'
};

async function uploadDisputeEvidence(supabase, assets, orderId, uploaderId, fetchImpl = fetch) {
  if (!supabase?.storage || !supabase?.from) return { ok: false, error: 'Evidence storage is unavailable.' };
  if (!Array.isArray(assets) || assets.length < 1 || assets.length > MAX_EVIDENCE_FILES) {
    return { ok: false, error: 'Choose between 1 and 5 evidence files.' };
  }

  const files = assets.map((asset, index) => ({
    name: 'evidence-' + (index + 1) + '.' + (EXTENSIONS[asset?.mimeType] || 'bin'),
    mimeType: asset?.mimeType,
    sizeBytes: Number(asset?.fileSize)
  }));
  const checked = validateDisputeEvidence(files, orderId, uploaderId);
  if (!checked.ok) return checked;

  const uploaded = [];
  try {
    const rows = [];
    for (let index = 0; index < assets.length; index++) {
      const asset = assets[index];
      if (typeof asset.uri !== 'string' || !asset.uri) throw new Error('An evidence file has no readable URI.');
      const response = await fetchImpl(asset.uri);
      if (!response.ok) throw new Error('Could not read evidence file ' + (index + 1) + '.');
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== files[index].sizeBytes) throw new Error('Evidence file size changed. Please select it again.');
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

module.exports = { uploadDisputeEvidence };
