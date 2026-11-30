import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { requireSupabaseAdminSecret } from '../src/lib/supabase/admin-secret.ts';
import { requireSupabaseConfig } from '../src/lib/supabase/env.ts';
import { normalizePhoneNumber } from '../src/features/auth/phone.ts';

class ProvisioningError extends Error {}

export async function verifyProfileSchema(supabase) {
  const { error, status } = await supabase.from('profiles').select('id,role').limit(0);
  if (error || status !== 200) {
    throw new ProvisioningError('Could not verify public.profiles (id, role). Check the development credentials and apply the identity migration before retrying.');
  }
}

export async function provisionResearcher(supabase, { phone, fullName, password }) {
  await verifyProfileSchema(supabase);

  const result = await supabase.auth.admin.createUser({
    phone,
    password,
    phone_confirm: true,
    user_metadata: { full_name: fullName },
  }).catch(() => null);

  if (['phone_exists', 'user_already_exists'].includes(result?.error?.code)) {
    throw new ProvisioningError('An Auth account already uses this number. Review it in the dashboard. No existing account was changed.');
  }
  if (!result?.data?.user || result.error) {
    throw new ProvisioningError('Auth user creation could not be confirmed. Check Authentication > Users before retrying. No profile changes were attempted.');
  }

  const { id } = result.data.user;
  const inserted = await supabase.from('profiles')
    .insert({ id, role: 'researcher' })
    .then(response => response, () => null);
  if (inserted && !inserted.error) return;

  // A failed response can still mean the insert committed.
  const profile = await supabase.from('profiles').select('role').eq('id', id)
    .maybeSingle().then(response => response, () => null);
  if (profile && !profile.error && profile.data?.role === 'researcher') return;

  const rejected = [400, 401, 403, 404, 409, 422].includes(inserted?.status);
  if (rejected && profile && !profile.error && profile.data === null) {
    const rollback = await supabase.auth.admin.deleteUser(id).catch(() => null);
    if (rollback && !rollback.error) {
      throw new ProvisioningError('The profile insert was rejected. The newly created Auth account was removed.');
    }
  }

  throw new ProvisioningError(`Provisioning is incomplete or could not be verified. Inspect Auth and profiles for user ID ${id} before retrying.`);
}

async function run() {
  if (!process.stdin.isTTY || !process.stdout.isTTY || process.argv.length !== 2) {
    throw new ProvisioningError('Run pnpm supabase:provision-researcher in an interactive terminal without arguments.');
  }

  let config;
  let secret;
  try {
    config = requireSupabaseConfig();
    secret = requireSupabaseAdminSecret();
  } catch (error) {
    throw new ProvisioningError(error.message);
  }

  let muted = false;
  const terminalOutput = new Writable({
    write(chunk, encoding, done) {
      if (muted) done();
      else process.stdout.write(chunk, encoding, done);
    },
  });
  const input = createInterface({ input: process.stdin, output: terminalOutput, terminal: true, historySize: 0 });
  const cancel = new AbortController();
  input.on('SIGINT', () => cancel.abort());
  const ask = prompt => input.question(prompt, { signal: cancel.signal });

  let credentials;
  try {
    const confirmation = await ask(`Target: ${config.url}\nType development to confirm this is the development project and the account is synthetic: `);
    if (confirmation !== 'development') throw new ProvisioningError('Cancelled. No remote changes made.');

    const phone = (await ask('Synthetic mobile number in E.164 format: ')).trim();
    if (normalizePhoneNumber(phone) !== phone) {
      throw new ProvisioningError('Enter an E.164 number such as +12025550100.');
    }
    const fullName = (await ask('Synthetic full name: ')).trim();
    if (!fullName) throw new ProvisioningError('Enter a full name.');

    process.stdout.write('Password (hidden): ');
    muted = true;
    const password = await ask('');
    process.stdout.write('\nConfirm password (hidden): ');
    const confirmationPassword = await ask('');
    if (!password || password !== confirmationPassword) {
      throw new ProvisioningError('Passwords must be non-empty and match.');
    }
    credentials = { phone, fullName, password };
  } finally {
    input.close();
    if (muted) process.stdout.write('\n');
  }

  const supabase = createClient(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (url, init) => fetch(url, { ...init, redirect: 'error' }) },
  });
  await provisionResearcher(supabase, credentials);
  console.log('Synthetic researcher account and profile created.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(error => {
    if (error.name === 'AbortError') console.error('Cancelled.');
    else console.error(error instanceof ProvisioningError ? error.message : 'Provisioning could not be verified. Check the development dashboard before retrying.');
    process.exitCode = 1;
  });
}
