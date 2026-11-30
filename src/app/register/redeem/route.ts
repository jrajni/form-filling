import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { hashInvitationToken } from '@/features/auth/invitation-token';
import { parseRegistrationRequest } from '@/features/registration/request';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
const unavailable = 'This invitation is unavailable. Ask the study researcher for help.';
const uncertain = 'Registration could not be confirmed. Contact the study researcher before retrying.';

function reply(body: object, status = 200, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...headers, ...extraHeaders } });
}

async function readJson(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  try {
    const decoder = new TextDecoder();
    let body = '';
    let bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode()) as unknown;
      bytes += value.byteLength;
      if (bytes > 2048) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: NextRequest) {
  const host = request.headers.get('host');
  const origin = request.headers.get('origin');
  const isLocal = !!host && /^(localhost|127[.]0[.]0[.]1|\[::1\])(:[0-9]+)?$/.test(host);
  const sameOrigin = !!host && (origin === `https://${host}` || (isLocal && origin === `http://${host}`));
  if (!sameOrigin || request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return reply({ error: 'Invalid registration request.' }, 403);
  }
  const input = parseRegistrationRequest(await readJson(request));
  if (!input) return reply({ error: 'Check your invitation and password requirements.' }, 400);

  try {
    const admin = createSupabaseAdminClient();
    const claim = input.intent === 'redeem' ? randomUUID() : null;
    const { data: invitation, error } = await admin.rpc('inspect_registration_invite', {
      invite_digest: hashInvitationToken(input.token),
      claim,
    }).single<{ outcome: string; mobile: string | null }>();

    if (error || !invitation) return reply({ error: 'Registration is temporarily unavailable.' }, 503);
    if (invitation.outcome === 'limited') {
      return reply({ error: 'Too many attempts. Wait a minute and try again.' }, 429, { 'Retry-After': '60' });
    }
    if (invitation.outcome !== 'ready' || !invitation.mobile) return reply({ error: unavailable }, 404);

    if (input.intent === 'inspect') {
      return reply({ maskedMobile: `+91 •••••• ${invitation.mobile.slice(-4)}` });
    }

    const { data: created, error: authError } = await admin.auth.admin.createUser({
      phone: invitation.mobile,
      password: input.password,
      phone_confirm: true,
      app_metadata: { registration_claim_id: claim },
    });

    if (authError?.code === 'weak_password') {
      const { data: released, error: releaseError } = await admin.rpc('finish_registration_invite', {
        claim, auth_user_id: null,
      });
      if (!released || releaseError) return reply({ error: uncertain }, 503);
      return reply({ error: 'Choose a stronger password and try again.' }, 400);
    }
    if (authError || !created.user) return reply({ error: uncertain }, 503);

    const { data: completed, error: completionError } = await admin.rpc('finish_registration_invite', {
      claim, auth_user_id: created.user.id,
    });
    if (completionError || completed !== true) return reply({ error: uncertain }, 503);

    try {
      const supabase = await createSupabaseServerClient();
      const { error: loginError } = await supabase.auth.signInWithPassword({
        phone: invitation.mobile, password: input.password,
      });
      return reply({ next: loginError ? '/login' : '/patient/diary/new' });
    } catch {
      return reply({ next: '/login' });
    }
  } catch {
    return reply({ error: uncertain }, 503);
  }
}
