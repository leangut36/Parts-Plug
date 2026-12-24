'use strict';
const MESSAGE_THREAD_PAGE_SIZE = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function messagePageCursor(rows) {
  if (!Array.isArray(rows)) return null;
  const valid = rows.filter(row => row && typeof row.id === 'string' && UUID.test(row.id) && typeof row.created_at === 'string' && Number.isFinite(Date.parse(row.created_at)));
  if (!valid.length) return null;
  valid.sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||a.id.localeCompare(b.id));
  const oldest=valid[0];
  return {createdAt:new Date(Date.parse(oldest.created_at)).toISOString(),id:oldest.id};
}
function messagePageFilter(cursor) {
  if (!cursor || typeof cursor.createdAt !== 'string' || !Number.isFinite(Date.parse(cursor.createdAt)) || typeof cursor.id !== 'string' || !UUID.test(cursor.id)) return null;
  const timestamp=new Date(Date.parse(cursor.createdAt)).toISOString();
  return `created_at.lt.${timestamp},and(created_at.eq.${timestamp},id.lt.${cursor.id})`;
}
function mergeMessagePages(existing,incoming) {
  const byId=new Map();
  for(const row of [...(Array.isArray(existing)?existing:[]),...(Array.isArray(incoming)?incoming:[])]) {
    if(!row||typeof row.id!=='string'||!UUID.test(row.id)||typeof row.body!=='string'||typeof row.created_at!=='string'||!Number.isFinite(Date.parse(row.created_at))) continue;
    const previous=byId.get(row.id);
    if(!previous||Date.parse(row.created_at)>=Date.parse(previous.created_at)) byId.set(row.id,row);
  }
  return [...byId.values()].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id.localeCompare(a.id));
}
module.exports={MESSAGE_THREAD_PAGE_SIZE,messagePageCursor,messagePageFilter,mergeMessagePages};
