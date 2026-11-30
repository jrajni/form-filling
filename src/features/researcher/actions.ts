'use server';

import { revalidatePath } from 'next/cache';
import { resolveWorkspace } from '@/features/auth/access';
import { createInvitationToken } from '@/features/auth/invitation-token';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { parseNewPatient } from './patient-input';

export type AddPatientState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'success'; subjectNumber: string; expiresAt: string; registrationPath: string };

export async function addPatient(_previous: AddPatientState, formData: FormData): Promise<AddPatientState> {
  const supabase = await createSupabaseServerClient();
  if (await resolveWorkspace(supabase) !== '/researcher') {
    return { status: 'error', message: 'Sign in as a researcher to add patients.' };
  }

  const patient = parseNewPatient(formData);
  if (patient.error) return { status: 'error', message: patient.error };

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
    registrationPath: `/register#token=${token}`,
  };
}
