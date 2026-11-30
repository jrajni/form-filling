import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInvitationToken } from '../src/features/auth/invitation-token.ts';
import { invitationTokenFromHash, parseRegistrationRequest } from '../src/features/registration/request.ts';

test('captures only one valid invitation token from the URL fragment', () => {
  const { token } = createInvitationToken();
  assert.equal(invitationTokenFromHash(`#token=${token}`), token);
  assert.equal(invitationTokenFromHash(`#token=${token}&token=${token}`), null);
  assert.equal(invitationTokenFromHash('#token=invalid'), null);
  assert.equal(invitationTokenFromHash(''), null);
});

test('validates POST intent and password byte length and discards untrusted phone values', () => {
  const { token } = createInvitationToken();
  const password = 'synthetic-password';
  assert.deepEqual(parseRegistrationRequest({ intent: 'redeem', token, password, phone: '+916000000001' }),
    { intent: 'redeem', token, password });
  assert.deepEqual(parseRegistrationRequest({ intent: 'inspect', token }), { intent: 'inspect', token });
  assert.equal(parseRegistrationRequest({ intent: 'redeem', token, password: 'short' }), null);
  assert.equal(parseRegistrationRequest({ intent: 'redeem', token, password: '🔒'.repeat(19) }), null);
  assert.equal(parseRegistrationRequest({ intent: 'other', token }), null);
});
