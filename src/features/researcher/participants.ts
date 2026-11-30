import 'server-only';

import type { createSupabaseServerClient } from '@/lib/supabase/server';

const PAGE_SIZE = 25;
export const participantStatuses = ['active', 'pending', 'withdrawn'] as const;
export type ParticipantStatus = typeof participantStatuses[number];

type Participant = {
  id: string;
  subject_number: string;
  full_name: string | null;
  status: ParticipantStatus;
  enrollment_date: string;
};

export async function loadResearcherParticipants(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  page: number,
) {
  const offset = (page - 1) * PAGE_SIZE;
  // Participant RLS scopes each query to rows assigned to this researcher.
  const [list, active, pending, withdrawn] = await Promise.all([
    supabase.from('participants').select('id,subject_number,full_name,status,enrollment_date', { count: 'exact' })
      .order('created_at', { ascending: false }).order('id').range(offset, offset + PAGE_SIZE - 1)
      .returns<Participant[]>(),
    ...participantStatuses.map(status =>
      supabase.from('participants').select('id', { head: true, count: 'exact' }).eq('status', status),
    ),
  ]);

  if ((list.error && list.status !== 416) ||
      [active, pending, withdrawn].some(result => result.error || result.count === null)) return null;

  const total = list.count ?? ((active.count ?? 0) + (pending.count ?? 0) + (withdrawn.count ?? 0));
  return {
    participants: list.data ?? [],
    counts: { total, active: active.count ?? 0, pending: pending.count ?? 0, withdrawn: withdrawn.count ?? 0 },
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
