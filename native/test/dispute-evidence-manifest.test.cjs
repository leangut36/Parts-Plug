'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const { buildDisputeEvidenceManifest, MAX_TOTAL_BYTES, MAX_FILE_BYTES } = require('../lib/dispute-evidence-manifest');
const rows = [
 {order_id:'o1',uploader_id:'b1',object_path:'private/a.jpg',mime_type:'image/jpeg',size_bytes:1024,created_at:'2026-12-20T10:00:00Z'},
 {order_id:'o1',uploader_id:'s1',object_path:'private/b.pdf',mime_type:'application/pdf',size_bytes:2048,created_at:'2026-12-21T10:00:00Z'},
 {order_id:'o2',uploader_id:'b1',object_path:'private/c.jpg',mime_type:'image/jpeg',size_bytes:99},
 {order_id:'o1',uploader_id:'stranger',object_path:'private/d.jpg',mime_type:'image/jpeg',size_bytes:99}
];
test('summarizes only case evidence from its participants',()=>{const m=buildDisputeEvidenceManifest(rows,'o1','b1','s1');assert.equal(m.count,2);assert.equal(m.totalBytes,3072);assert.deepEqual(m.byType,{image:1,pdf:1});assert.deepEqual(m.byRole,{buyer:1,seller:1});});
test('never exposes private storage object paths',()=>assert.equal(JSON.stringify(buildDisputeEvidenceManifest(rows,'o1','b1','s1')).includes('private/'),false));
test('orders files chronologically and normalizes timestamps',()=>{const m=buildDisputeEvidenceManifest(rows,'o1','b1','s1');assert.equal(m.files[0].uploaderRole,'buyer');assert.equal(m.files[1].uploadedAt,'2026-12-21T10:00:00.000Z');});
test('rejects evidence records above the aggregate storage limit',()=>{const m=buildDisputeEvidenceManifest([{order_id:'o1',uploader_id:'b1',object_path:'x',mime_type:'image/jpeg',size_bytes:MAX_TOTAL_BYTES+1}],'o1','b1','s1');assert.equal(m.count,0);assert.equal(m.withinStorageLimit,true);assert.equal(m.rejectedCount,1);});
test('ignores malformed sizes and dates',()=>{const m=buildDisputeEvidenceManifest([{order_id:'o1',uploader_id:'b1',object_path:'x',mime_type:'image/jpeg',size_bytes:-1},{order_id:'o1',uploader_id:'b1',object_path:'ok',mime_type:'image/jpeg',size_bytes:10,created_at:'bad'}],'o1','b1','s1');assert.equal(m.count,1);assert.equal(m.files[0].uploadedAt,null);assert.equal(m.rejectedCount,1);});
test('rejects incomplete or identical participant identity',()=>{assert.equal(buildDisputeEvidenceManifest(rows,'','b1','s1'),null);assert.equal(buildDisputeEvidenceManifest(rows,'o1','b1','b1'),null);});
test('deduplicates repeated storage objects without double-counting',()=>{const m=buildDisputeEvidenceManifest([rows[0],{...rows[0],size_bytes:9000}], 'o1','b1','s1');assert.equal(m.count,1);assert.equal(m.totalBytes,1024);assert.equal(m.duplicateCount,1);});
test('rejects unsupported MIME types and per-file oversize records',()=>{const m=buildDisputeEvidenceManifest([{...rows[0],mime_type:'text/html'},{...rows[1],size_bytes:MAX_FILE_BYTES+1}], 'o1','b1','s1');assert.equal(m.count,0);assert.equal(m.rejectedCount,2);});
test('keeps individually valid files but flags aggregate evidence above 25 MB',()=>{const m=buildDisputeEvidenceManifest([1,2,3].map((n)=>({order_id:'o1',uploader_id:n===2?'s1':'b1',object_path:'file-'+n,mime_type:'image/jpeg',size_bytes:9*1024*1024})), 'o1','b1','s1');assert.equal(m.count,3);assert.equal(m.withinStorageLimit,false);});
