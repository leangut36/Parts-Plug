'use strict';

const BUCKET = 'dispute-evidence';
const SIGNED_URL_SECONDS = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_FILENAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;

function isEvidencePathForOrder(path, orderId, uploaderId) {
  if (typeof path !== 'string' || path.length > 500 ||
      !UUID.test(String(orderId || '')) || !UUID.test(String(uploaderId || ''))) return false;
  const segments = path.split('/');
  return segments.length === 3 &&
    segments[0] === orderId &&
    segments[1] === uploaderId &&
    SAFE_FILENAME.test(segments[2]) &&
    segments[2] !== '.' && segments[2] !== '..';
}

async function createDisputeEvidenceLink(supabase, file, order, viewerId) {
  if (!supabase?.storage || !file || !order || !viewerId) {
    return { ok: false, error: 'Evidence access details are incomplete.' };
  }
  const isParticipant = viewerId === order.buyerId || viewerId === order.sellerId;
  const uploaderIsParticipant = file.uploader_id === order.buyerId || file.uploader_id === order.sellerId;
  if (!isParticipant || !uploaderIsParticipant || order.testMode !== true || file.order_id !== order.id) {
    return { ok: false, error: 'Only participants in this test order can view its evidence.' };
  }
  const path = file.object_path;
  if (!isEvidencePathForOrder(path, order.id, file.uploader_id)) {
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

module.exports = { BUCKET, SIGNED_URL_SECONDS, isEvidencePathForOrder, createDisputeEvidenceLink };
