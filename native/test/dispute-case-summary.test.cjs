'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDisputeCaseSummary } = require('../lib/dispute-case-summary');

const order = { id: 'order-1', buyer_id: 'buyer-1', seller_id: 'seller-1' };
const dispute = { order_id: 'order-1', status: 'open', response_due_at: '2026-12-23T10:00:00Z' };

test('builds a buyer case summary from validated participant evidence and latest note', () => {
  const result = buildDisputeCaseSummary({
    order, dispute,
    evidence: [
      { order_id: 'order-1', uploader_id: 'buyer-1', object_path: 'proof/a.jpg', mime_type: 'image/jpeg', size_bytes: 1024 },
      { order_id: 'order-1', uploader_id: 'stranger', object_path: 'proof/x.jpg', mime_type: 'image/jpeg', size_bytes: 1024 },
      { order_id: 'other', uploader_id: 'seller-1', object_path: 'proof/b.pdf', mime_type: 'application/pdf', size_bytes: 1024 }
    ],
    notes: [
      { order_id: 'order-1', author_id: 'buyer-1', body: 'Original note', created_at: '2026-12-20T10:00:00Z' },
      { order_id: 'order-1', author_id: 'seller-1', body: '  Tracking   details attached  ', created_at: '2026-12-21T10:00:00Z' }
    ]
  }, 'buyer-1', Date.parse('2026-12-22T10:00:00Z'));
  assert.equal(result.role, 'buyer');
  assert.equal(result.nextAction, 'wait_or_add_evidence');
  assert.equal(result.evidenceCount, 1);
  assert.deepEqual(result.evidenceByType, { image: 1 });
  assert.equal(result.evidenceRejectedCount, 0);
  assert.equal(result.noteCount, 2);
  assert.equal(result.latestNote.authorRole, 'seller');
  assert.equal(result.latestNote.preview, 'Tracking details attached');
});

test('hides case details from non-participants and mismatched orders', () => {
  assert.equal(buildDisputeCaseSummary({ order, dispute }, 'stranger'), null);
  assert.equal(buildDisputeCaseSummary({ order, dispute: { ...dispute, order_id: 'other' } }, 'buyer-1'), null);
});

test('summarizes seller response and closed cases', () => {
  const responded = buildDisputeCaseSummary({
    order, dispute: { ...dispute, status: 'reviewing', seller_responded_at: '2026-12-22T09:00:00Z' }
  }, 'buyer-1');
  assert.equal(responded.nextAction, 'review_response');
  const closed = buildDisputeCaseSummary({
    order, dispute: { ...dispute, status: 'resolved' }
  }, 'seller-1');
  assert.equal(closed.isClosed, true);
  assert.equal(closed.nextAction, 'none');
});

test('marks an unanswered expired response deadline overdue', () => {
  const result = buildDisputeCaseSummary({
    order, dispute: { ...dispute, response_due_at: '2026-12-20T10:00:00Z' }
  }, 'seller-1', Date.parse('2026-12-22T10:00:00Z'));
  assert.equal(result.responseOverdue, true);
  assert.equal(result.nextAction, 'respond_urgently');
});

test('excludes unsupported MIME types and reports rejected evidence consistently', () => {
  const result = buildDisputeCaseSummary({
    order, dispute,
    evidence: [{ order_id: 'order-1', uploader_id: 'buyer-1', object_path: 'x', mime_type: 'text/html', size_bytes: 500 }],
    notes: [{ order_id: 'order-1', author_id: 'buyer-1', body: 'x'.repeat(300), created_at: '2026-12-20T10:00:00Z' },
      { order_id: 'order-1', author_id: 'seller-1', body: 'bad date', created_at: 'invalid' }]
  }, 'buyer-1');
  assert.deepEqual(result.evidenceByType, {});
  assert.equal(result.evidenceCount, 0);
  assert.equal(result.evidenceRejectedCount, 1);
  assert.equal(result.latestNote.preview.length, 160);
  assert.equal(result.noteCount, 1);
});

test('deduplicates evidence consistently across summary counters and manifest', () => {
  const file = { order_id: 'order-1', uploader_id: 'buyer-1', object_path: 'proof/a.jpg', mime_type: 'image/jpeg', size_bytes: 2048 };
  const result = buildDisputeCaseSummary({ order, dispute, evidence: [file, { ...file }] }, 'buyer-1');
  assert.equal(result.evidenceCount, 1);
  assert.equal(result.evidenceManifest.count, 1);
  assert.equal(result.evidenceDuplicateCount, 1);
  assert.deepEqual(result.evidenceByType, { image: 1 });
});

test('exposes aggregate storage limit state from the validated manifest', () => {
  const evidence = [1, 2, 3].map(n => ({ order_id: 'order-1', uploader_id: n === 2 ? 'seller-1' : 'buyer-1', object_path: 'proof/' + n, mime_type: 'application/pdf', size_bytes: 9 * 1024 * 1024 }));
  const result = buildDisputeCaseSummary({ order, dispute, evidence }, 'seller-1');
  assert.equal(result.evidenceCount, 3);
  assert.equal(result.evidenceWithinStorageLimit, false);
});
