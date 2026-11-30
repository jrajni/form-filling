'use client';

import { createBrowserClient } from '@supabase/ssr';
import { requireSupabaseConfig, supabaseCookieOptions } from './env';

export function createSupabaseBrowserClient() {
  const { url, publishableKey } = requireSupabaseConfig();
  return createBrowserClient(url, publishableKey, { cookieOptions: supabaseCookieOptions });
}
