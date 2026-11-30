import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadConsent } from '@/features/patient/consent/consent';
import { readSupabaseConfig } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };

export async function GET() {
  if (!readSupabaseConfig()) return new Response(null, { status: 503, headers });
  const { data } = await loadConsent(await createSupabaseServerClient());
  if (data?.document_version !== 'diary-consent-v1') return new Response(null, { status: 404, headers });

  const pdf = await readFile(join(process.cwd(), 'study-content', 'consent-diary-v1.pdf'));
  return new Response(new Uint8Array(pdf), {
    headers: {
      ...headers,
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="physioresearch-consent.pdf"',
    },
  });
}
