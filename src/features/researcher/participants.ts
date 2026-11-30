import 'server-only';

import type { createSupabaseServerClient } from '@/lib/supabase/server';
import { dashboardStages, type OnboardingStage } from './onboarding-stage';

const PAGE_SIZE = 25;

type UserClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type Participant = {
  id: string;
  subject_number: string;
  full_name: string | null;
  onboarding_stage: OnboardingStage;
  enrollment_date: string;
};
type ReviewParticipant = Participant & {
  mobile_e164: string | null;
  digital_consent_at: string | null;
  researcher_id: string;
  identity_verified_by: string | null;
  identity_verified_at: string | null;
  activated_at: string | null;
};

export async function loadResearcherParticipants(supabase: UserClient, page: number) {
  const offset = (page - 1) * PAGE_SIZE;
  const [list, ...stageCounts] = await Promise.all([
    supabase.from('participants').select('id,subject_number,full_name,onboarding_stage,enrollment_date', { count: 'exact' })
      .order('created_at', { ascending: false }).order('id').range(offset, offset + PAGE_SIZE - 1)
      .returns<Participant[]>(),
    ...dashboardStages.map(({ stages }) =>
      supabase.from('participants').select('id', { head: true, count: 'exact' }).in('onboarding_stage', stages),
    ),
  ]);

  if ((list.error && list.status !== 416) || stageCounts.some(result => result.error || result.count === null)) return null;

  const total = list.count ?? stageCounts.reduce((sum, result) => sum + (result.count ?? 0), 0);
  return {
    participants: list.data ?? [],
    counts: [
      { label: 'Total', count: total },
      ...dashboardStages.map(({ label }, index) => ({ label, count: stageCounts[index].count ?? 0 }))
        .filter(({ label, count }) => label !== 'Consent recorded' || count > 0),
    ],
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function loadParticipantReview(supabase: UserClient, id: string) {
  const participant = await supabase.from('participants')
    .select('id,subject_number,full_name,onboarding_stage,enrollment_date,mobile_e164,digital_consent_at,identity_verified_at,identity_verified_by,researcher_id,activated_at')
    .eq('id', id).maybeSingle<ReviewParticipant>();
  if (participant.error) return { status: 'error' } as const;
  if (!participant.data) return { status: 'missing' } as const;

  const redeemed = await supabase.rpc('assigned_participant_redeemed_at', { target_id: id });
  if (redeemed.error) return { status: 'error' } as const;
  return { status: 'ready', participant: participant.data, redeemedAt: redeemed.data as string | null } as const;
}
