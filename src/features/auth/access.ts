import 'server-only';

import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { readSupabaseConfig } from '@/lib/supabase/env';

type Workspace = '/patient' | '/patient/pending' | '/researcher';
type UserClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function resolveWorkspace(supabase: UserClient): Promise<Workspace | null> {
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (error || !userId) return null;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (profileError) return null;
  if (profile?.role === 'researcher') return '/researcher';
  if (profile?.role !== 'patient') return null;

  const { data: participant, error: participantError } = await supabase
    .from('participants')
    .select('id')
    .eq('patient_profile_id', userId)
    .eq('status', 'active')
    .maybeSingle();

  if (participantError) return null;
  if (participant) return '/patient';

  const { data: pending, error: pendingError } = await supabase.rpc('has_pending_patient_onboarding');
  return !pendingError && pending === true ? '/patient/pending' : null;
}

export async function getWorkspace() {
  if (!readSupabaseConfig()) return null;
  return resolveWorkspace(await createSupabaseServerClient());
}

export async function requireWorkspace(expected: Workspace) {
  const workspace = await getWorkspace();
  if (!workspace) redirect('/login');
  if (workspace !== expected) redirect(workspace);
}
