const test=require('node:test'); const assert=require('node:assert/strict');
const {validateVehicle,normalizeVehicle,vehicleLabel,fitmentIncludesYear,matchesVehicleFitment,filterListingsForVehicle}=require('../lib/garage');
test('validates and normalizes a vehicle for the garage',()=>{const r=validateVehicle({year:'2018',make:' BMW ',model:'X3',trim:'M40i'});assert.equal(r.ok,true);assert.equal(r.value.make,'BMW');assert.equal(r.value.year,2018);});
test('rejects invalid years and missing make or model',()=>{assert.equal(validateVehicle({year:'1800',make:'BMW',model:'X3'}).ok,false);assert.equal(validateVehicle({year:2018,make:'',model:'X3'}).ok,false);assert.equal(validateVehicle({year:2018,make:'BMW',model:''}).ok,false);});
test('normalizes database garage rows and rejects malformed rows',()=>{assert.equal(normalizeVehicle({id:'v1',year:2018,make:'BMW',model:'X3'}).id,'v1');assert.equal(normalizeVehicle({id:'v2',year:'bad',make:'BMW',model:'X3'}),null);});
test('builds readable garage labels',()=>assert.equal(vehicleLabel({year:2018,make:'BMW',model:'X3',trim:'M40i'}),'2018 BMW X3 M40i'));
test('requires year, make and model with word boundaries',()=>{const car={year:2018,make:'BMW',model:'X3'};assert.equal(matchesVehicleFitment({fitment:'2018 BMW X3 / X4'},car),true);assert.equal(matchesVehicleFitment({fitment:'2018 BMW X5'},car),false);assert.equal(matchesVehicleFitment({fitment:'BMW X3'},car),false);assert.equal(matchesVehicleFitment({fitment:'2018 BMW X30'},car),false);assert.equal(matchesVehicleFitment({fitment:'2018 BMW X3X'},car),false);assert.equal(matchesVehicleFitment({fitment:''},car),false);});
test('supports explicit model-year ranges without substring false positives',()=>{assert.equal(fitmentIncludesYear('2016-2020 BMW X3',2018),true);assert.equal(fitmentIncludesYear('2016 to 2020 BMW X3',2020),true);assert.equal(fitmentIncludesYear('2016-2020 BMW X3',2021),false);assert.equal(fitmentIncludesYear('20180 BMW X3',2018),false);});
test('normalizes punctuation in make and model names',()=>{const car={year:2020,make:'Mercedes-Benz',model:'C-Class'};assert.equal(matchesVehicleFitment({fitment:'2019–2021 MERCEDES BENZ C CLASS'},car),true);});
test('filters only explicitly compatible listings',()=>{const rows=[{id:'a',fitment:'2018 BMW X3 M40i'},{id:'b',fitment:'2018 BMW X5'},{id:'c',fitment:'2016-2020 BMW X3'}];assert.deepEqual(filterListingsForVehicle(rows,{year:2018,make:'BMW',model:'X3'}).map(x=>x.id),['a','c']);});
test('honors explicitly declared trim and engine constraints',()=>{
 const base={year:2018,make:'BMW',model:'X3',trim:'M40i',engine:'B58'};
 assert.equal(matchesVehicleFitment({fitment:'2018 BMW X3; trim: M40i; engine: B58'},base),true);
 assert.equal(matchesVehicleFitment({fitment:'2018 BMW X3; trim: xDrive30i; engine: B48'},base),false);
 assert.equal(matchesVehicleFitment({fitment:'2018 BMW X3; trim: M40i'}, {...base,trim:'sDrive30i'}),false);
 assert.equal(matchesVehicleFitment({fitment:'2018 BMW X3; engine: B58'}, {...base,engine:''}),false);
});
test('keeps broad fitment compatible when no variant restriction is declared',()=>{
 const base={year:2018,make:'BMW',model:'X3',trim:'M40i',engine:'B58'};
 assert.equal(matchesVehicleFitment({fitment:'2018 BMW X3'},base),true);
});
test('rejects reversed year ranges instead of matching an endpoint as an exact year',()=>{
 for (const fitment of ['2020-2016 BMW X3','2020–2016 BMW X3','2020 to 2016 BMW X3','2020 through 2016 BMW X3']) {
  assert.equal(fitmentIncludesYear(fitment,2018),false);
  assert.equal(fitmentIncludesYear(fitment,2020),false);
  assert.equal(matchesVehicleFitment({fitment},{year:2020,make:'BMW',model:'X3'}),false);
 }
});
test('keeps valid ranges inclusive at both endpoints',()=>{
 assert.equal(fitmentIncludesYear('2016-2020 BMW X3',2016),true);
 assert.equal(fitmentIncludesYear('2016-2020 BMW X3',2020),true);
});
