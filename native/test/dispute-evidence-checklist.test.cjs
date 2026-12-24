'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeEvidenceChecklist, hasCurrentTracking } = require('../lib/dispute-evidence-checklist');

const now = Date.parse('2026-12-23T12:00:00Z');
const order = { id: 'order-1', createdAt: '2026-12-20T10:00:00Z', viewerRole: 'buyer' };
const dispute = { orderId: 'order-1', status: 'open' };

test('builds a role-aware checklist and identifies the first missing item', () => {
  const result = disputeEvidenceChecklist(dispute, order, [], [], [], now);
  assert.equal(result.role, 'buyer');
  assert.equal(result.completed, 1);
  assert.equal(result.nextAction.key, 'tracking');
});
test('valid order-level tracking satisfies the tracking evidence requirement', () => {
  const result = disputeEvidenceChecklist(dispute, { ...order, carrier: 'UPS', trackingNumber: '1Z12345678' }, [], [], [], now);
  assert.equal(result.items.find(item => item.key === 'tracking').complete, true);
});
test('private evidence and non-empty case notes count only for the same order', () => {
  const result = disputeEvidenceChecklist(dispute, order,
    [{ order_id: 'order-1', object_path: 'private/a.jpg' }, { order_id: 'other' }],
    [{ order_id: 'order-1', body: 'Package arrived damaged' }, { order_id: 'other', body: 'x' }], [], now);
  assert.equal(result.items.find(item => item.key === 'evidence').complete, true);
  assert.equal(result.items.find(item => item.key === 'conversation').complete, true);
});
test('seller role is preserved and closed cases suppress next action', () => {
  const result = disputeEvidenceChecklist({ ...dispute, status: 'resolved' },
    { ...order, viewerRole: 'seller' }, [], [], [], now);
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
  const result = disputeEvidenceChecklist(dispute, order, [null, {}], [null, { order_id: 'order-1', body: '  ' }], [], now);
  assert.equal(result.completed, 1);
});
test('latest tracking correction replaces a previously valid tracking number', () => {
  const result = disputeEvidenceChecklist(dispute, { ...order, carrier: 'UPS', trackingNumber: '1Z12345678' }, [], [], [
    { id: 'old', order_id: order.id, event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z12345678', created_at: '2026-12-22T10:00:00Z' },
    { id: 'new', order_id: order.id, event_type: 'tracking_updated', carrier: '', tracking_number: '', created_at: '2026-12-23T10:00:00Z' }
  ], now);
  assert.equal(result.items.find(item => item.key === 'tracking').complete, false);
});
test('future and other-order tracking events cannot satisfy the checklist', () => {
  assert.equal(hasCurrentTracking(order, [
    { order_id: order.id, event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z12345678', created_at: '2026-12-24T10:00:00Z' },
    { order_id: 'other', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z12345678', created_at: '2026-12-22T10:00:00Z' }
  ], now), false);
});
test('malformed latest tracking identifier does not fall back to stale valid tracking', () => {
  assert.equal(hasCurrentTracking({ ...order, carrier: 'UPS', trackingNumber: '1Z12345678' }, [
    { id: 'old', order_id: order.id, event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z12345678', created_at: '2026-12-22T10:00:00Z' },
    { id: 'new', order_id: order.id, event_type: 'tracking_updated', carrier: 'UPS', tracking_number: 'bad', created_at: '2026-12-23T10:00:00Z' }
  ], now), false);
});
