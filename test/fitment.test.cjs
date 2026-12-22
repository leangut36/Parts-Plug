'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const context={};vm.runInNewContext(readFileSync('preview/v85/fitment.js','utf8'),context);
const assess=context.PartsPlugFitment.assess;
const civic={year:2018,make:'Honda',model:'Civic'};
test('explicit year range and make/model returns possible, not guaranteed',()=>assert.equal(assess('2016-2020 Honda Civic',civic),'possible'));
test('single explicit year is supported',()=>assert.equal(assess('2018 Honda Civic',civic),'possible'));
test('year outside explicit range is rejected',()=>assert.equal(assess('2016-2017 Honda Civic',civic),'year-mismatch'));
test('explicit exclusion overrides broad range',()=>assert.equal(assess('2016-2020 Honda Civic except 2018',civic),'year-mismatch'));
test('make/model token matching avoids substring false positives',()=>assert.equal(assess('2016-2020 Honda Civic Type R', {...civic,model:'Civic Si'}),'unknown'));
test('missing year range remains unknown',()=>assert.equal(assess('Honda Civic',civic),'unknown'));
test('invalid vehicle data remains unknown',()=>assert.equal(assess('2016-2020 Honda Civic',{...civic,year:0}),'unknown'));
test('accent and punctuation normalization works',()=>assert.equal(context.PartsPlugFitment.normalize('CITROËN C4'),'citroen c4'));
test('explicit engine match remains possible',()=>assert.equal(assess('2016-2020 Honda Civic; Engine: L15B7', {...civic,engine:'L15B7'}),'possible'));
test('explicit engine mismatch is rejected',()=>assert.equal(assess('2016-2020 Honda Civic; Engine: K20C1', {...civic,engine:'L15B7'}),'engine-mismatch'));
test('multiple explicitly listed engines are supported',()=>assert.equal(assess('2016-2020 Honda Civic; Engines: K20C1 / L15B7', {...civic,engine:'L15B7'}),'possible'));
test('engine text without explicit label remains advisory',()=>assert.equal(assess('2016-2020 Honda Civic K20C1', {...civic,engine:'L15B7'}),'possible'));

test('server fitment API requires an exact model match instead of substring matching',()=>{
 const server=readFileSync('server.js','utf8');
 assert.match(server,/lower\\(trim\\(@model\\)\\)=lower\\(trim\\(f\\.model\\)\\)/);
 assert.doesNotMatch(server,/instr\\(lower\\(@model\\),\\s*lower\\(f\\.model\\)\\)/);
});
