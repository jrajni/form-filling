'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { resolveWorkspace } from '@/features/auth/access';
import { createInvitationToken } from '@/features/auth/invitation-token';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isParticipantId } from './onboarding-stage';
import { registrationOrigin } from './registration-origin';
import { parseNewPatient } from './patient-input';

export type AddPatientState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'success'; subjectNumber: string; expiresAt: string; registrationUrl: string };

export async function addPatient(_previous: AddPatientState, formData: FormData): Promise<AddPatientState> {
  const supabase = await createSupabaseServerClient();
  if (await resolveWorkspace(supabase) !== '/researcher') {
    return { status: 'error', message: 'Sign in as a researcher to add patients.' };
  }

  const patient = parseNewPatient(formData);
  if (patient.error) return { status: 'error', message: patient.error };

  const origin = registrationOrigin(process.env.APP_PUBLIC_ORIGIN, process.env.NODE_ENV, (await headers()).get('host'));
  if (!origin) return { status: 'error', message: 'Registration links require a configured HTTPS public application origin.' };

  const { token, tokenHash } = createInvitationToken();
  const { data, error } = await supabase.rpc('add_patient_with_invite', {
    patient_name: patient.fullName,
    patient_mobile: patient.mobile,
    invitation_hash: tokenHash,
  }).single<{ subject_number: string; expires_at: string }>();

  if (error?.code === '23505') {
    return { status: 'error', message: 'This mobile number is already registered or invited for your study.' };
  }
  if (error || !data) {
    return { status: 'error', message: 'Could not confirm patient creation. Check the participant list before retrying.' };
  }

  revalidatePath('/researcher');
  return {
    status: 'success',
    subjectNumber: data.subject_number,
    expiresAt: data.expires_at,
    registrationUrl: new URL(`/register#token=${token}`, origin).href,
  };
}

export async function reviewParticipant(_previous: string | null, formData: FormData) {
  const id = formData.get('participantId');
  const action = formData.get('reviewAction');
  if (!isParticipantId(id) || action !== 'verify_identity') {
    return 'Invalid review request.';
  }
  if (formData.get('identityConfirmed') !== 'on') {
    return 'Confirm that you verified the patient’s identity.';
  }

  const supabase = await createSupabaseServerClient();
  if (await resolveWorkspace(supabase) !== '/researcher') return 'Researcher access is required.';
  const { data, error } = await supabase.rpc('review_assigned_participant', {
    target_id: id, review_action: action,
  });
  if (error) return 'Could not save the review. Refresh before trying again.';
  if (data !== 'verified') return 'This participant is unavailable for review.';

  revalidatePath('/researcher');
  revalidatePath(`/researcher/participants/${id}`);
  return 'Identity verification recorded.';
}
