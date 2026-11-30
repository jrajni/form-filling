import 'server-only';

import type { createSupabaseServerClient } from '@/lib/supabase/server';

export type ConsentDocument = {
  participant_name: string | null;
  document_version: string;
  content: string;
  source_reference: string;
  document_id: string;
  accepted_at: string | null;
};

export async function loadConsent(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>) {
  return await supabase.rpc('read_my_consent_document').maybeSingle<ConsentDocument>();
}
