'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {uploadDisputeEvidence,hasEvidenceSignature}=require('../lib/dispute-evidence-upload');
const order='123e4567-e89b-42d3-a456-426614174000',user='123e4567-e89b-42d3-b456-426614174001';
const jpeg=new Uint8Array([0xff,0xd8,0xff,0xd9]).buffer;
const asset={uri:'file://photo.jpg',mimeType:'image/jpeg',fileSize:4};
function fakeClient({failAt,insertError}={}) {
 const uploaded=[],removed=[],inserted=[];
 return {uploaded,removed,inserted,
  storage:{from:bucket=>({upload:async(path,bytes,options)=>{uploaded.push({bucket,path,bytes,options});return{error:failAt===uploaded.length?{message:'storage unavailable'}:null};},remove:async paths=>{removed.push(...paths);return{error:null};}})},
  from:table=>({insert:async rows=>{inserted.push({table,rows});return{error:insertError||null};}})
 };
}
const fetchBytes=async()=>({ok:true,arrayBuffer:async()=>jpeg});
test('uploads signature-verified private image bytes and participant metadata',async()=>{const c=fakeClient();const r=await uploadDisputeEvidence(c,[asset],order,user,fetchBytes);assert.equal(r.ok,true);assert.equal(c.uploaded.length,1);assert.equal(c.uploaded[0].bucket,'dispute-evidence');assert.equal(c.inserted[0].table,'test_dispute_evidence');assert.equal(c.inserted[0].rows[0].uploader_id,user);});
test('accepts picker assets without optional fileSize and validates actual bytes',async()=>{const c=fakeClient();const r=await uploadDisputeEvidence(c,[{uri:asset.uri,mimeType:asset.mimeType}],order,user,fetchBytes);assert.equal(r.ok,true);assert.equal(c.inserted[0].rows[0].size_bytes,4);});
test('rejects missing file sizes before uploading',async()=>{const c=fakeClient();const r=await uploadDisputeEvidence(c,[{...asset,fileSize:0}],order,user);assert.equal(r.ok,false);assert.equal(c.uploaded.length,0);});
test('recognizes JPEG, PNG, WebP and PDF file signatures',()=>{assert.equal(hasEvidenceSignature(new Uint8Array([255,216,255,0]).buffer,'image/jpeg'),true);assert.equal(hasEvidenceSignature(new Uint8Array([137,80,78,71,13,10,26,10]).buffer,'image/png'),true);assert.equal(hasEvidenceSignature(new Uint8Array([82,73,70,70,0,0,0,0,87,69,66,80]).buffer,'image/webp'),true);assert.equal(hasEvidenceSignature(new TextEncoder().encode('%PDF-1.7').buffer,'application/pdf'),true);});
test('rejects spoofed MIME types before any storage write',async()=>{const c=fakeClient();const r=await uploadDisputeEvidence(c,[{uri:asset.uri,mimeType:asset.mimeType}],order,user,async()=>({ok:true,arrayBuffer:async()=>new TextEncoder().encode('<html>').buffer}));assert.equal(r.ok,false);assert.match(r.error,/do not match/);assert.equal(c.uploaded.length,0);});
test('rolls back earlier objects when a later upload fails',async()=>{const c=fakeClient({failAt:2});const r=await uploadDisputeEvidence(c,[asset,{...asset,uri:'file://second.jpg'}],order,user,fetchBytes);assert.equal(r.ok,false);assert.equal(c.uploaded.length,2);assert.equal(c.removed.length,1);});
test('removes uploaded objects when metadata registration fails',async()=>{const c=fakeClient({insertError:{message:'metadata rejected'}});const r=await uploadDisputeEvidence(c,[asset],order,user,fetchBytes);assert.equal(r.ok,false);assert.equal(c.removed.length,1);});
test('rejects oversized bytes even when picker omits fileSize',async()=>{const c=fakeClient();const r=await uploadDisputeEvidence(c,[{uri:asset.uri,mimeType:asset.mimeType}],order,user,async()=>({ok:true,arrayBuffer:async()=>new Uint8Array(10*1024*1024+1).buffer}));assert.equal(r.ok,false);assert.equal(c.uploaded.length,0);});
