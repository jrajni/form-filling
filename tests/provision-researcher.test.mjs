import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { provisionResearcher } from '../scripts/provision-researcher.mjs';

const account = {
  phone: '+12025550100',
  fullName: 'Synthetic Researcher',
  password: 'fake-password-for-tests-only',
};
const id = '00000000-0000-4000-8000-000000000001';
const authUser = { id, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-11-30T00:00:00Z' };

function fakeClient({ schema = 200, authError, insert = 201, existing = [], rollback = 200 } = {}) {
  const calls = [];
  const supabase = createClient('https://synthetic.example', 'sb_secret_fake_test', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      async fetch(input, options) {
        const { pathname, searchParams } = new URL(input);
        const { method, body } = options;
        calls.push([method, pathname]);
        const json = (payload, status = 200) => Response.json(payload, { status });

        if (pathname === '/rest/v1/profiles' && searchParams.get('limit') === '0') {
          return schema === 200 ? json([]) : json({ code: "PGRST205", message: "Table missing" }, schema);
        }
        if (pathname === '/auth/v1/admin/users' && method === 'POST') {
          assert.deepEqual(JSON.parse(body), {
            phone: account.phone, password: account.password, phone_confirm: true,
            user_metadata: { full_name: account.fullName },
          });
          if (authError) return json({ message: 'Duplicate', error_code: authError }, 422);
          return json(authUser);
        }
        if (pathname === '/rest/v1/profiles' && method === 'POST') {
          assert.deepEqual(JSON.parse(body), { id, role: 'researcher' });
          if (insert === 201) return new Response(null, { status: 201 });
          return json({ message: 'Insert failed' }, insert);
        }
        if (pathname === '/rest/v1/profiles' && method === 'GET') return json(existing);
        if (pathname === `/auth/v1/admin/users/${id}` && method === 'GET') return json(authUser);
        if (pathname === `/auth/v1/admin/users/${id}` && method === 'DELETE') {
          return rollback === 200 ? json(authUser) : json({ message: 'Delete failed' }, rollback);
        }
        assert.fail(`Unexpected Supabase request: ${method} ${pathname}`);
      },
    },
  });
  return { supabase, calls };
}

test('checks profiles before creating a confirmed phone user and researcher profile', async () => {
  const { supabase, calls } = fakeClient();
  await provisionResearcher(supabase, account);
  assert.deepEqual(calls, [
    ['GET', '/rest/v1/profiles'], ['POST', '/auth/v1/admin/users'], ['POST', '/rest/v1/profiles'],
  ]);
});

test('missing schema and duplicate accounts stop without profile or cleanup writes', async () => {
  const missing = fakeClient({ schema: 404 });
  await assert.rejects(provisionResearcher(missing.supabase, account), /Could not verify/);
  assert.equal(missing.calls.length, 1);
  const duplicate = fakeClient({ authError: 'phone_exists' });
  await assert.rejects(provisionResearcher(duplicate.supabase, account), /already uses/);
  assert.equal(duplicate.calls.length, 2);
});

test('definitive profile rejection rolls back only the newly created Auth user', async () => {
  const { supabase, calls } = fakeClient({ insert: 403 });
  await assert.rejects(provisionResearcher(supabase, account), /newly created Auth account was removed/);
  assert.deepEqual(calls.at(-1), ['DELETE', `/auth/v1/admin/users/${id}`]);
});

test('a lost insert response reconciles success and preserves ambiguous accounts', async () => {
  const committed = fakeClient({ insert: 500, existing: [{ role: 'researcher' }] });
  await provisionResearcher(committed.supabase, account);
  assert.ok(committed.calls.every(([method]) => method !== 'DELETE'));

  const uncertain = fakeClient({ insert: 500 });
  await assert.rejects(provisionResearcher(uncertain.supabase, account), /before retrying/);
  assert.ok(uncertain.calls.every(([method]) => method !== 'DELETE'));
});

test('a failed rollback reports the new account for manual review', async () => {
  const { supabase } = fakeClient({ insert: 403, rollback: 403 });
  await assert.rejects(provisionResearcher(supabase, account), new RegExp(id));
});
