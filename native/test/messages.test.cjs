const test = require('node:test');
const assert = require('node:assert/strict');
const { validateMessage, groupConversations, sortThreadMessages, MAX_MESSAGE_LENGTH } = require('../lib/messages');

test('trims valid messages', () => assert.deepEqual(validateMessage('  Is this available?  '), {ok:true,body:'Is this available?'}));
test('rejects blank messages', () => assert.equal(validateMessage('  ').ok, false));
test('enforces database 2000 character limit', () => {
  assert.equal(validateMessage('x'.repeat(MAX_MESSAGE_LENGTH)).ok, true);
  assert.equal(validateMessage('x'.repeat(MAX_MESSAGE_LENGTH + 1)).ok, false);
});
test('groups conversations by listing and buyer and keeps latest message', () => {
  const rows = [
    {id:'1',listing_id:'l1',buyer:'b1',sender:'b1',body:'first',created_at:'2026-01-01T00:00:00Z'},
    {id:'2',listing_id:'l1',buyer:'b1',sender:'s1',body:'latest',created_at:'2026-01-02T00:00:00Z',listings:{title:'Turbo'}},
    {id:'3',listing_id:'l2',buyer:'b1',sender:'b1',body:'other',created_at:'2026-01-01T12:00:00Z'}
  ];
  const grouped = groupConversations(rows, 's1');
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].preview, 'latest');
  assert.equal(grouped[0].title, 'Turbo');
  assert.equal(grouped[0].sentByMe, true);
});
test('does not merge different buyers on the same listing', () => {
  const rows = ['b1','b2'].map((buyer,i)=>({id:String(i),listing_id:'l',buyer,sender:buyer,body:'hi',created_at:'2026-01-01T00:00:00Z'}));
  assert.equal(groupConversations(rows,'seller').length, 2);
});
test('ignores malformed message rows', () => assert.equal(groupConversations([{id:'x'}], 'u').length, 0));
test('sorts thread messages oldest to newest without mutating input', () => {
  const rows = [{id:'2',body:'b',created_at:'2026-01-02'},{id:'1',body:'a',created_at:'2026-01-01'}];
  assert.deepEqual(sortThreadMessages(rows).map(x=>x.id), ['1','2']);
  assert.equal(rows[0].id, '2');
});
test('deduplicates overlapping refresh and realtime message batches', () => {
  const first = {id:'m1',body:'hello',created_at:'2026-01-01T00:00:00Z'};
  const second = {id:'m2',body:'world',created_at:'2026-01-02T00:00:00Z'};
  assert.deepEqual(sortThreadMessages([second,first,{...first,body:'duplicate'}]), [first,second]);
});
test('drops invalid timestamps and keeps stable order for equal timestamps', () => {
  const first = {id:'m1',body:'first',created_at:'2026-01-01T00:00:00Z'};
  const second = {id:'m2',body:'second',created_at:'2026-01-01T00:00:00Z'};
  assert.deepEqual(sortThreadMessages([{id:'bad',body:'bad',created_at:'not-a-date'},first,second]).map(row=>row.id), ['m1','m2']);
});

test('computes unread counts and latest previews in a single grouped result', () => {
  const rows = [
    {id:'a',listing_id:'l1',buyer:'b1',sender:'buyer',body:'question',created_at:'2026-01-01T00:00:00Z'},
    {id:'b',listing_id:'l1',buyer:'b1',sender:'seller',body:'answer',created_at:'2026-01-02T00:00:00Z'},
    {id:'c',listing_id:'l1',buyer:'b1',sender:'buyer',body:'follow up',created_at:'2026-01-03T00:00:00Z'},
    {id:'d',listing_id:'l2',buyer:'b1',sender:'buyer',body:'other listing',created_at:'2026-01-04T00:00:00Z'}
  ];
  const grouped = groupConversations(rows, 'seller', [
    {listing_id:'l1',buyer:'b1',last_read_at:'2026-01-01T12:00:00Z'}
  ]);
  assert.equal(grouped[0].listing_id, 'l2');
  assert.equal(grouped[0].unreadCount, 1);
  const first = grouped.find(thread => thread.listing_id === 'l1');
  assert.equal(first.unreadCount, 1);
  assert.equal(first.preview, 'follow up');
  assert.equal(first.count, 3);
});
test('ignores invalid message dates and safely separates composite conversation keys', () => {
  const rows = [
    {id:'1',listing_id:'a:b',buyer:'c',sender:'x',body:'one',created_at:'2026-01-01T00:00:00Z'},
    {id:'2',listing_id:'a',buyer:'b:c',sender:'y',body:'two',created_at:'2026-01-02T00:00:00Z'},
    {id:'bad',listing_id:'a',buyer:'b:c',sender:'y',body:'bad',created_at:'invalid'}
  ];
  const grouped = groupConversations(rows, 'seller');
  assert.equal(grouped.length, 2);
  assert.notEqual(grouped[0].key, grouped[1].key);
});
