const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');

for (const file of ['index.html', 'preview/v85/index.html']) {
  const html = readFileSync(file, 'utf8');
  const start = html.indexOf('function matchesCar(');
  const source = html.slice(start, html.indexOf('\nfunction ', start + 1));
  const matchesCar = vm.runInNewContext(source + '\nmatchesCar');
  const car = { year: '2018', make: 'BMW', model: 'X3', trim: 'M40i', engine: 'B58' };
  const cases = [
    ['accepts the lower range boundary and aftermarket brands', '2018-2020 BMW X3 | M40i | B58', car, true],
    ['accepts upper range boundary', '2017–2018 bmw x3', car, true],
    ['matches independently for several vehicles', '2022 Toyota GR86; 2018 BMW X3', car, true],
    ['accepts an engine restriction without a trim', '2018 BMW X3 || B58', car, true],
    ['rejects engine mismatch', '2018 BMW X3 || B48', car, false],
    ['rejects missing required trim', '2018 BMW X3 | M40i', { ...car, trim: '' }, false],
    ['rejects overlapping model names', '2018 BMW X3 M', car, false],
    ['rejects a year belonging to another vehicle', '2018 BMW X5; 2019 BMW X3', car, false],
    ['rejects reversed ranges', '2020-2018 BMW X3', car, false],
    ['rejects unstructured text', 'Universal B58 fits X3', car, false],
  ];
  for (const [name, fitment, vehicle, expected] of cases) {
    test(file + ' ' + name, () => assert.equal(matchesCar({ brand: 'Aftermarket', fitment }, vehicle), expected));
  }
}
