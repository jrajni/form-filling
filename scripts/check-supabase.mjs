import { requireSupabaseConfig } from '../src/lib/supabase/env.ts';

let config;
try {
  config = requireSupabaseConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

try {
  const response = await fetch(new URL('/auth/v1/health', config.url), {
    headers: { apikey: config.publishableKey },
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    console.error(`Supabase Auth health check returned HTTP ${response.status}.`);
    process.exitCode = 1;
  } else {
    console.log('Supabase Auth health endpoint is reachable.');
  }
  await response.body?.cancel();
} catch {
  console.error('Could not reach the Supabase Auth health endpoint.');
  process.exitCode = 1;
}
