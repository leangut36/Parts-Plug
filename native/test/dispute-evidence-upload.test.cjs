'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { uploadDisputeEvidence } = require('../lib/dispute-evidence-upload');

const order = '123e4567-e89b-42d3-a456-426614174000';
const user = '123e4567-e89b-42d3-b456-426614174001';
const asset = { uri: 'file://photo.jpg', mimeType: 'image/jpeg', fileSize: 4 };
function fakeClient({ uploadError, insertError } = {}) {
  const uploaded = [], removed = [], inserted = [];
  return {
    uploaded, removed, inserted,
    storage: { from: bucket => ({
      upload: async (path, bytes, options) => { uploaded.push({bucket,path,bytes,options}); return {error:uploadError||null}; },
      remove: async paths => { removed.push(...paths); return {error:null}; }
    }) },
    from: table => ({ insert: async rows => { inserted.push({table,rows}); return {error:insertError||null}; } })
  };
}

test('uploads private image bytes and registers participant-scoped metadata', async () => {
  const client = fakeClient();
  const result = await uploadDisputeEvidence(client,[asset],order,user,async()=>({ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer}));
  assert.equal(result.ok,true);
  assert.equal(client.uploaded.length,1);
  assert.equal(client.uploaded[0].bucket,'dispute-evidence');
  assert.equal(client.inserted[0].table,'test_dispute_evidence');
  assert.equal(client.inserted[0].rows[0].uploader_id,user);
});

test('rejects missing file sizes before uploading', async () => {
  const client = fakeClient();
  const result = await uploadDisputeEvidence(client,[{...asset,fileSize:0}],order,user);
  assert.equal(result.ok,false);
  assert.equal(client.uploaded.length,0);
});

test('removes already uploaded objects when a later upload fails', async () => {
  const client = fakeClient({uploadError:{message:'storage unavailable'}});
  const result = await uploadDisputeEvidence(client,[asset],order,user,async()=>({ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer}));
  assert.equal(result.ok,false);
  assert.equal(client.removed.length,0);
});

test('removes uploaded objects when metadata registration fails', async () => {
  const client = fakeClient({insertError:{message:'metadata rejected'}});
  const result = await uploadDisputeEvidence(client,[asset],order,user,async()=>({ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer}));
  assert.equal(result.ok,false);
  assert.equal(client.removed.length,1);
});
