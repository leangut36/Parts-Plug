'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeEvidenceChecklist } = require('../lib/dispute-evidence-checklist');

const order = { id: 'order-1', createdAt: '2026-12-20T10:00:00Z', viewerRole: 'buyer' };
const dispute = { orderId: 'order-1', status: 'open' };

test('builds a role-aware checklist and identifies the first missing item', () => {
  const result = disputeEvidenceChecklist(dispute, order);
  assert.equal(result.role, 'buyer');
  assert.equal(result.completed, 1);
  assert.equal(result.nextAction.key, 'tracking');
});
test('tracking satisfies the tracking evidence requirement', () => {
  const result = disputeEvidenceChecklist(dispute, { ...order, trackingNumber: '1Z123' });
  assert.equal(result.items.find(item => item.key === 'tracking').complete, true);
});
test('private evidence and non-empty case notes count only for the same order', () => {
  const result = disputeEvidenceChecklist(dispute, order,
    [{ order_id: 'order-1', object_path: 'private/a.jpg' }, { order_id: 'other' }],
    [{ order_id: 'order-1', body: 'Package arrived damaged' }, { order_id: 'other', body: 'x' }]);
  assert.equal(result.items.find(item => item.key === 'evidence').complete, true);
  assert.equal(result.items.find(item => item.key === 'conversation').complete, true);
});
test('seller role is preserved and closed cases suppress next action', () => {
  const result = disputeEvidenceChecklist({ ...dispute, status: 'resolved' },
    { ...order, viewerRole: 'seller' });
  assert.equal(result.role, 'seller');
  assert.equal(result.closed, true);
  assert.equal(result.nextAction, null);
});
test('rejects mismatched orders and invalid viewer roles', () => {
  assert.equal(disputeEvidenceChecklist(dispute, { ...order, id: 'other' }), null);
  assert.equal(disputeEvidenceChecklist(dispute, { ...order, viewerRole: 'stranger' }), null);
  assert.equal(disputeEvidenceChecklist(null, order), null);
});
test('malformed evidence and notes do not inflate completion', () => {
  const result = disputeEvidenceChecklist(dispute, order, [null, {}], [null, { order_id: 'order-1', body: '  ' }]);
  assert.equal(result.completed, 1);
});
