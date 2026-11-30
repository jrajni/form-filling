import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { requireSupabaseAdminSecret } from './admin-secret';
import { requireSupabaseConfig } from './env';

export function createSupabaseAdminClient() {
  const { url } = requireSupabaseConfig();
  return createClient(url, requireSupabaseAdminSecret(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
