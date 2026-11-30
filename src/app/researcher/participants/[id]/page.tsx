import { Alert, Badge, Button, Paper, Stack, Text, Title } from '@mantine/core';
import { notFound, redirect } from 'next/navigation';
import { resolveWorkspace } from '@/features/auth/access';
import { isParticipantId, onboardingStages } from '@/features/researcher/onboarding-stage';
import { loadParticipantReview } from '@/features/researcher/participants';
import { ReviewControls } from '@/features/researcher/review-controls';
import { ParticipantResearch } from '@/features/research/participant-research';
import { readSupabaseConfig } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const dateTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});

function recordedAt(timestamp: string | null) {
  return timestamp ? `${dateTime.format(new Date(timestamp))} IST` : 'Not recorded';
}

export default async function ParticipantReviewPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; to?: string }>;
}) {
  if (!readSupabaseConfig()) redirect('/login');
  const supabase = await createSupabaseServerClient();
  const workspace = await resolveWorkspace(supabase);
  if (workspace !== '/researcher') redirect(workspace ?? '/login');

  const { id } = await params;
  if (!isParticipantId(id)) notFound();
  const review = await loadParticipantReview(supabase, id);
  if (review.status === 'missing') notFound();

  return (
    <Stack>
      <Button component="a" href="/researcher?tab=participants" variant="outline" w="fit-content">Back to participants</Button>
      <Title order={1}>Participant review</Title>
      {review.status === 'error' ? <Alert color="red">Could not load this review. Refresh to try again.</Alert> : (
        <Paper withBorder p="md">
          <Stack align="start">
            <Title order={2} size="h3">{review.participant.full_name || review.participant.subject_number}</Title>
            <Text>{review.participant.subject_number}</Text>
            {review.participant.mobile_e164 && <Text>Assigned mobile: {review.participant.mobile_e164}</Text>}
            <Badge color={onboardingStages[review.participant.onboarding_stage].color}>
              {onboardingStages[review.participant.onboarding_stage].label}
            </Badge>
            <Text>Invitation redeemed: {recordedAt(review.redeemedAt)}</Text>
            <Text>Digital consent: {recordedAt(review.participant.digital_consent_at)}</Text>
            {review.participant.identity_verified_at && (
              <Text>Identity verification: {recordedAt(review.participant.identity_verified_at)}</Text>
            )}
            <Text>Activation: {recordedAt(review.participant.activated_at)}</Text>
            {['registered', 'awaiting_consent', 'awaiting_approval'].includes(review.participant.onboarding_stage) && (
              <ReviewControls
                id={id}
                verified={Boolean(review.participant.identity_verified_at)
                  && review.participant.identity_verified_by === review.participant.researcher_id}
              />
            )}
          </Stack>
        </Paper>
      )}
      {review.status === 'ready' && ['active', 'withdrawn'].includes(review.participant.onboarding_stage) && (
        <ParticipantResearch supabase={supabase} id={id}
          active={review.participant.onboarding_stage === 'active'} filters={await searchParams} />
      )}
    </Stack>
  );
}
