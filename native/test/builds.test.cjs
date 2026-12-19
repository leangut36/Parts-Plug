const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeBuild, filterBuilds, validateBuildDraft, isSafeBuildPhotoPath, MAX_BUILD_PHOTOS } = require('../lib/builds');

test('normalizes public build fields and caps photo paths', () => {
  const row = {id:'1',owner:'u1',title:'  Track X3 ',vehicle:'2018 BMW X3 M40i',photo_paths:Array.from({length:8},(_,i)=>`u1/${i}.jpg`)};
  const build = normalizeBuild(row);
  assert.equal(build.title,'Track X3');
  assert.equal(build.photoPaths.length,MAX_BUILD_PHOTOS);
});
test('rejects malformed or incomplete public rows', () => {
  assert.equal(normalizeBuild(null),null);
  assert.equal(normalizeBuild({id:'1',owner:'u',title:'',vehicle:'BMW'}),null);
  assert.equal(normalizeBuild({id:'1',owner:'u',title:'x'.repeat(61),vehicle:'BMW'}),null);
});
test('rejects external, absolute and traversal photo paths', () => {
  for (const path of ['https://evil.example/a.jpg','//evil.example/a.jpg','/u/photo.jpg','u/../private.jpg','u\\\\private.jpg','u/photo.jpg?token=x','']) {
    assert.equal(isSafeBuildPhotoPath(path),false,path);
  }
  assert.equal(isSafeBuildPhotoPath('user-123/build_1/photo-1.jpg'),true);
});
test('public build normalization drops unsafe photo references', () => {
  const build = normalizeBuild({id:'1',owner:'u',title:'Build',vehicle:'BMW',photo_paths:['https://evil.test/a','u/../secret','u/photo.jpg']});
  assert.deepEqual(build.photoPaths,['u/photo.jpg']);
});
test('searches title, vehicle and description case-insensitively', () => {
  const rows = [
    {id:'1',owner:'u',title:'Street setup',vehicle:'2018 BMW X3',description:'B58 build'},
    {id:'2',owner:'v',title:'Honda project',vehicle:'Civic Si'}
  ];
  assert.deepEqual(filterBuilds(rows,'b58').map(x=>x.id),['1']);
  assert.deepEqual(filterBuilds(rows,'CIVIC').map(x=>x.id),['2']);
});
test('multi-word search requires every term across all searchable fields', () => {
  const rows = [
    {id:'1',owner:'u',title:'Track project',vehicle:'2018 BMW X3 M40i',description:'B58 turbo'},
    {id:'2',owner:'v',title:'BMW restoration',vehicle:'E46 M3',description:'track setup'},
    {id:'3',owner:'w',title:'Honda build',vehicle:'Civic Si'}
  ];
  assert.deepEqual(filterBuilds(rows,'BMW track').map(x=>x.id),['1','2']);
  assert.deepEqual(filterBuilds(rows,'BMW Civic').map(x=>x.id),[]);
});
test('search ignores punctuation and accents', () => {
  const rows = [{id:'1',owner:'u',title:'Cafe racer',vehicle:'BMW-X3',description:'street build'}];
  assert.deepEqual(filterBuilds(rows,'café bmw x3').map(x=>x.id),['1']);
});
test('sorts newest first without mutating source', () => {
  const rows = [
    {id:'old',owner:'u',title:'Old',vehicle:'BMW',created_at:'2025-01-01'},
    {id:'new',owner:'u',title:'New',vehicle:'BMW',created_at:'2026-01-01'}
  ];
  assert.deepEqual(filterBuilds(rows,'').map(x=>x.id),['new','old']);
  assert.equal(rows[0].id,'old');
});
test('validates build draft limits and trims values', () => {
  assert.deepEqual(validateBuildDraft({title:' Project ',vehicle:' BMW ',description:' test '}),{ok:true,value:{title:'Project',vehicle:'BMW',description:'test'}});
  assert.equal(validateBuildDraft({title:'',vehicle:'BMW'}).ok,false);
  assert.equal(validateBuildDraft({title:'x'.repeat(61),vehicle:'BMW'}).ok,false);
});
test('ranks exact title and vehicle matches ahead of description-only matches', () => {
  const rows = [
    {id:'desc',owner:'u',title:'Street build',vehicle:'Honda Civic',description:'BMW X3 project',created_at:'2026-12-16'},
    {id:'vehicle',owner:'v',title:'My project',vehicle:'BMW X3 M40i',description:'Track setup',created_at:'2026-12-15'},
    {id:'title',owner:'w',title:'BMW X3 street',vehicle:'2018 BMW X3',description:'Daily driver',created_at:'2026-12-14'},
    {id:'exact',owner:'z',title:'BMW X3',vehicle:'BMW X3',description:'Build',created_at:'2026-12-13'}
  ];
  assert.deepEqual(filterBuilds(rows,'BMW X3').map(x=>x.id),['exact','title','vehicle','desc']);
});
test('uses recency then id as deterministic tie-breakers for equal relevance', () => {
  const rows = [
    {id:'b',owner:'u',title:'BMW build',vehicle:'E46',created_at:'2026-12-15'},
    {id:'a',owner:'v',title:'BMW build',vehicle:'E90',created_at:'2026-12-15'},
    {id:'older',owner:'w',title:'BMW build',vehicle:'E30',created_at:'2026-12-14'}
  ];
  assert.deepEqual(filterBuilds(rows,'BMW').map(x=>x.id),['a','b','older']);
});

test('public build photos must belong to the build owner folder', () => {
  const build = normalizeBuild({
    id:'owned', owner:'seller-1', title:'Track build', vehicle:'BMW X3',
    photo_paths:[
      'seller-1/front.jpg',
      'seller-2/private.jpg',
      'seller-1/nested/rear.webp',
      'seller-1/../other.jpg'
    ]
  });
  assert.deepEqual(build.photoPaths, ['seller-1/front.jpg', 'seller-1/nested/rear.webp']);
});

test('photo ownership check rejects another owner's folder and accepts own nested keys', () => {
  const { isOwnedBuildPhotoPath } = require('../lib/builds');
  assert.equal(isOwnedBuildPhotoPath('seller-1/build/photo.jpg', 'seller-1'), true);
  assert.equal(isOwnedBuildPhotoPath('seller-10/photo.jpg', 'seller-1'), false);
  assert.equal(isOwnedBuildPhotoPath('seller-2/photo.jpg', 'seller-1'), false);
  assert.equal(isOwnedBuildPhotoPath('seller-1/../photo.jpg', 'seller-1'), false);
});

test('groups public builds by vehicle and ranks active vehicle communities first', () => {
  const { groupBuildsByVehicle } = require('../lib/builds');
  const rows = [
    {id:'a',owner:'u',title:'Track one',vehicle:'2018 BMW X3 M40i',created_at:'2026-12-15'},
    {id:'b',owner:'v',title:'Street setup',vehicle:'2018 BMW X3 M40i',created_at:'2026-12-16'},
    {id:'c',owner:'w',title:'Civic build',vehicle:'Honda Civic Si',created_at:'2026-12-17'}
  ];
  const groups = groupBuildsByVehicle(rows, '');
  assert.equal(groups[0].vehicle, '2018 BMW X3 M40i');
  assert.equal(groups[0].builds.length, 2);
  assert.deepEqual(groups[0].builds.map(build => build.id), ['b', 'a']);
  assert.deepEqual(groupBuildsByVehicle(rows, 'civic').map(group => group.builds.map(build => build.id)), [['c']]);
});
test('gallery grouping safely handles empty and invalid rows', () => {
  const { groupBuildsByVehicle } = require('../lib/builds');
  assert.deepEqual(groupBuildsByVehicle(null, ''), []);
  assert.deepEqual(groupBuildsByVehicle([{id:'x',owner:'u',title:'',vehicle:'BMW'}], ''), []);
});


test('garage vehicle build filter matches vehicle identity, not description mentions', () => {
  const { filterBuildsForVehicle } = require('../lib/builds');
  const rows = [
    {id:'match',owner:'u',title:'Track setup',vehicle:'2018 BMW X3 M40i',description:'B58'},
    {id:'description-only',owner:'v',title:'Honda build',vehicle:'Civic Si',description:'Fits BMW X3 too'},
    {id:'wrong-year',owner:'w',title:'Older X3',vehicle:'2017 BMW X3 M40i'}
  ];
  assert.deepEqual(filterBuildsForVehicle(rows,{year:2018,make:'BMW',model:'X3'}).map(x=>x.id),['match']);
});

test('garage vehicle build filter fails closed for incomplete vehicle identity', () => {
  const { filterBuildsForVehicle } = require('../lib/builds');
  const rows = [{id:'1',owner:'u',title:'BMW project',vehicle:'2018 BMW X3'}];
  assert.deepEqual(filterBuildsForVehicle(rows,null),[]);
  assert.deepEqual(filterBuildsForVehicle(rows,{year:2018}),[]);
});

test('public build search normalizes accented Latin text without dropping letters', () => {
  const { normalizeBuildSearchText } = require('../lib/builds');
  assert.equal(normalizeBuildSearchText('Café BMW-X3'), 'cafe bmw x3');
  const rows = [{id:'accent',owner:'u',title:'Café build',vehicle:'BMW X3'}];
  assert.deepEqual(filterBuilds(rows, 'cafe').map(build => build.id), ['accent']);
});

test('public build search preserves non-Latin letters and numbers', () => {
  const { normalizeBuildSearchText } = require('../lib/builds');
  assert.equal(normalizeBuildSearchText('東京 BMW X3'), '東京 bmw x3');
  const rows = [{id:'jp',owner:'u',title:'東京 project',vehicle:'Nissan Z'}];
  assert.deepEqual(filterBuilds(rows, '東京').map(build => build.id), ['jp']);
});

test('garage build matching uses exact vehicle tokens and rejects substring collisions', () => {
  const { filterBuildsForVehicle } = require('../lib/builds');
  const rows = [
    {id:'exact',owner:'u',title:'Exact',vehicle:'2018 BMW X3 M40i'},
    {id:'model-collision',owner:'v',title:'X30',vehicle:'2018 BMW X30 M40i'},
    {id:'year-collision',owner:'w',title:'Year',vehicle:'20180 BMW X3 M40i'},
    {id:'description-only',owner:'x',title:'Mention',vehicle:'Civic Si',description:'2018 BMW X3'}
  ];
  assert.deepEqual(
    filterBuildsForVehicle(rows, {year:2018, make:'BMW', model:'X3'}).map(row => row.id),
    ['exact']
  );
});

test('garage build matching can narrow by supplied trim and engine tokens', () => {
  const { filterBuildsForVehicle } = require('../lib/builds');
  const rows = [
    {id:'m40i',owner:'u',title:'M40i',vehicle:'2018 BMW X3 M40i B58'},
    {id:'sdrive',owner:'v',title:'sDrive',vehicle:'2018 BMW X3 sDrive30i B46'}
  ];
  assert.deepEqual(
    filterBuildsForVehicle(rows, {year:2018, make:'BMW', model:'X3', trim:'M40i', engine:'B58'}).map(row => row.id),
    ['m40i']
  );
});

test('public build engagement aggregates unique likes and identifies the viewer without exposing liker identities', () => {
  const { summarizeBuildEngagement } = require('../lib/builds');
  const builds = [{id:'a',title:'Track X3'}, {id:'b',title:'Civic'}];
  const likes = [
    {build_id:'a',user_id:'viewer'}, {build_id:'a',user_id:'viewer'},
    {build_id:'a',user_id:'other'}, {build_id:'b',user_id:'other'},
    {build_id:'unknown',user_id:'viewer'}, {build_id:'b',user_id:''}
  ];
  assert.deepEqual(summarizeBuildEngagement(builds, likes, 'viewer'), [
    {id:'a',title:'Track X3',likeCount:2,likedByViewer:true},
    {id:'b',title:'Civic',likeCount:1,likedByViewer:false}
  ]);
});

test('public build engagement handles missing arrays and anonymous viewers safely', () => {
  const { summarizeBuildEngagement } = require('../lib/builds');
  assert.deepEqual(summarizeBuildEngagement(null, null, null), []);
  assert.deepEqual(summarizeBuildEngagement([{id:'a'}], [{build_id:'a',user_id:'u'}], null),
    [{id:'a',likeCount:1,likedByViewer:false}]);
});
