'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { deliveryConfirmationRequest } = require('../lib/delivery-confirmation');

test('buyer can confirm delivery for a shipped test order', () => assert.deepEqual(deliveryConfirmationRequest({id:'order-1',role:'buyer',status:'shipped',testMode:true}), {ok:true,value:{p_order:'order-1'}}));
test('seller cannot confirm delivery', () => assert.equal(deliveryConfirmationRequest({id:'order-1',role:'seller',status:'shipped',testMode:true}).ok,false));
test('production orders cannot use test delivery confirmation', () => assert.equal(deliveryConfirmationRequest({id:'order-1',role:'buyer',status:'shipped',testMode:false}).ok,false));
test('unshipped orders cannot be confirmed', () => assert.equal(deliveryConfirmationRequest({id:'order-1',role:'buyer',status:'paid',testMode:true}).ok,false));
test('delivered orders cannot be confirmed twice', () => assert.equal(deliveryConfirmationRequest({id:'order-1',role:'buyer',status:'delivered',testMode:true}).ok,false));
test('missing order identity is rejected', () => assert.equal(deliveryConfirmationRequest({role:'buyer',status:'shipped',testMode:true}).ok,false));
