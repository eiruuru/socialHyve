import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { signedByHyveHQ } from '../supabase/functions/_shared/hiveSign.js';

const secret = 's'.repeat(40);
const now = 1800000000000;
const time = String(now);
const text = '{"action":"clients"}';
const sign = createHmac('sha256', secret).update(`${time}.${text}`).digest('hex');

test('accepts what HyveHQ signed', async () => { assert.equal(await signedByHyveHQ({ secret, time, sign, text, now }), true); });
test('refuses changed text, old requests, a wrong or missing secret', async () => {
  assert.equal(await signedByHyveHQ({ secret, time, sign, text: `${text} `, now }), false);
  assert.equal(await signedByHyveHQ({ secret, time, sign, text, now: now + 301000 }), false);
  assert.equal(await signedByHyveHQ({ secret: 'x'.repeat(40), time, sign, text, now }), false);
  assert.equal(await signedByHyveHQ({ secret: '', time, sign, text, now }), false);
  assert.equal(await signedByHyveHQ({ secret, time, sign: null, text, now }), false);
});
