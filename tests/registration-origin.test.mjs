import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registrationOrigin } from '../src/features/researcher/registration-origin.ts';

test('uses the configured HTTPS origin regardless of the request host', () => {
  assert.equal(registrationOrigin('https://study.example.org/', 'production', 'other.example.org'), 'https://study.example.org');
  assert.equal(registrationOrigin(undefined, 'production', 'study.example.org'), null);
});

test('allows loopback only in local development', () => {
  assert.equal(registrationOrigin(undefined, 'development', 'localhost:3000'), 'http://localhost:3000');
  assert.equal(registrationOrigin(undefined, 'development', '[::1]:3000'), 'http://[::1]:3000');
  assert.equal(registrationOrigin(undefined, 'development', 'other.example.org'), null);
  assert.equal(registrationOrigin('https://localhost', 'production', null), null);
});

test('rejects insecure origins and configurations containing URL components', () => {
  for (const origin of ['http://study.example.org', 'https://study.example.org/path', 'https://study.example.org?',
    'https://study.example.org#', 'https://user@study.example.org', 'invalid']) {
    assert.equal(registrationOrigin(origin, 'production', null), null);
  }
});
