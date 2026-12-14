const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sql = fs.readFileSync('supabase/participant_order_activity_timeline.sql', 'utf8');
test('order activity is append-only from application roles', () => {
  assert.match(sql, /REVOKE ALL ON public\.marketplace_order_events FROM anon,authenticated/);
  assert.match(sql, /GRANT SELECT ON public\.marketplace_order_events TO authenticated/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.record_marketplace_order_event\(\) FROM PUBLIC,anon,authenticated/);
});
test('timeline access is limited to order participants', () => {
  assert.match(sql, /o\.buyer_id=\(SELECT auth\.uid\(\)\) OR o\.seller_id=\(SELECT auth\.uid\(\)\)/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
});
test('status and tracking changes are audited by a database trigger', () => {
  assert.match(sql, /AFTER INSERT OR UPDATE OF status,carrier,tracking_number/);
  for (const event of ['order_created','status_changed','tracking_added','tracking_updated']) assert.ok(sql.includes(event));
});
test('migration backfills existing orders without duplicate events', () => {
  assert.match(sql, /WHERE NOT EXISTS \(SELECT 1 FROM public\.marketplace_order_events/);
  assert.match(sql, /ON CONFLICT DO NOTHING/);
});
