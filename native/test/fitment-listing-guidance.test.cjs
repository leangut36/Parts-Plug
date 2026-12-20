'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectSellerFitment } = require('../lib/fitment-listing-guidance');

test('warns when seller leaves fitment blank', () => assert.equal(inspectSellerFitment('').code, 'missing'));
test('asks for a year when only make and model are supplied', () => assert.equal(inspectSellerFitment('BMW X3').code, 'year_missing'));
test('asks for make and model after a year range', () => assert.equal(inspectSellerFitment('2016-2020').code, 'make_model_missing'));
test('flags a reversed model year range', () => assert.equal(inspectSellerFitment('2020-2016 BMW X3').code, 'reversed_year_range'));
test('suggests explicit variant restrictions for broad vehicle fitment', () => assert.equal(inspectSellerFitment('2016-2020 BMW X3').code, 'variants_unconfirmed'));
test('recognizes fitment with explicit trim and engine restrictions', () => assert.equal(inspectSellerFitment('2018 BMW X3; trim: M40i; engine: B58').code, 'structured'));
test('does not treat year-like engine codes as model years', () => assert.equal(inspectSellerFitment('BMW X3 B58').code, 'year_missing'));
