'use strict';

const BUCKET = 'dispute-evidence';
const SIGNED_URL_SECONDS = 60;

async function createDisputeEvidenceLink(supabase, file, order, viewerId) {
  if (!supabase?.storage || !file || !order || !viewerId) {
    return { ok: false, error: 'Evidence access details are incomplete.' };
  }
  const isParticipant = viewerId === order.buyerId || viewerId === order.sellerId;
  if (!isParticipant || order.testMode !== true || file.order_id !== order.id) {
    return { ok: false, error: 'Only participants in this test order can view its evidence.' };
  }
  const path = String(file.object_path || '');
  const ownerPrefix = String(order.id) + '/' + String(file.uploader_id || '') + '/';
  if (!file.uploader_id || !path.startsWith(ownerPrefix) || path.length > 500) {
    return { ok: false, error: 'Evidence storage path is invalid.' };
  }
  try {
    const { data, error } = await supabase.storage.from(BUCKET)
      .createSignedUrl(path, SIGNED_URL_SECONDS);
    if (error) throw error;
    if (!data?.signedUrl) throw new Error('Storage did not return a signed URL.');
    return { ok: true, value: { url: data.signedUrl, expiresIn: SIGNED_URL_SECONDS } };
  } catch (error) {
    return { ok: false, error: error.message || 'Evidence could not be opened.' };
  }
}

module.exports = { BUCKET, SIGNED_URL_SECONDS, createDisputeEvidenceLink };
