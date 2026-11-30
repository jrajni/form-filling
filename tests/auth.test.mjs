import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createInvitationToken, hashInvitationToken } from '../src/features/auth/invitation-token.ts';
import { INDIAN_MOBILE_PATTERN, normalizeIndianMobileNumber, normalizePhoneNumber } from '../src/features/auth/phone.ts';

test('normalizes international phone numbers without choosing a country', () => {
  assert.equal(normalizePhoneNumber(' +1 (202) 555-0100 '), '+12025550100');
  assert.equal(normalizePhoneNumber('+91 98765 43210'), '+919876543210');
});

test('rejects inputs outside the accepted international phone format', () => {
  for (const input of ['2025550100', '+02025550100', '+12025550100 ext 1', '+123', '+1234567890123456']) {
    assert.equal(normalizePhoneNumber(input), null);
  }
});

test('generates independent 256-bit invitation tokens and reproducible SHA-256 digests', () => {
  const first = createInvitationToken();
  const second = createInvitationToken();
  assert.equal(Buffer.from(first.token, 'base64url').byteLength, 32);
  assert.notEqual(first.token, second.token);
  assert.match(first.tokenHash, /^[0-9a-f]{64}$/);
  assert.equal(first.tokenHash, createHash('sha256').update(first.token).digest('hex'));
  assert.equal(hashInvitationToken(first.token), first.tokenHash);
});

test('normalizes national Indian mobile numbers to E.164', () => {
  for (const mobile of ['6000000000', '7000000000', '8000000000', '9000000000']) {
    assert.equal(normalizeIndianMobileNumber(mobile), `+91${mobile}`);
  }
});

test('rejects invalid, prefixed, and international inputs at the app boundary', () => {
  const browserPattern = new RegExp(`^(?:${INDIAN_MOBILE_PATTERN})$`);
  for (const input of ['', '987654321', '98765432101', '5123456789', '+919876543210',
    '919876543210', '+12025550100', '98765-43210', '987654321a', ' 9876543210', '9876543210\n']) {
    assert.equal(browserPattern.test(input), false);
    assert.equal(normalizeIndianMobileNumber(input), null);
  }

  assert.equal(normalizePhoneNumber('+12025550100'), '+12025550100');
});
