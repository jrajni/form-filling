'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function submitConsent(_previous: string | null, form: FormData): Promise<string> {
  const decision = form.get('decision');
  const id = form.get('documentId');
  if (typeof id !== 'string' || (decision !== 'accepted' && decision !== 'declined')) {
    return 'Choose an available consent option.';
  }
  if (decision === 'accepted' && form.get('confirmed') !== 'on') {
    return 'Check the consent box before submitting.';
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('submit_my_consent', { target_document: id, consent_decision: decision });
  if (error || (data !== 'accepted' && data !== 'declined')) {
    return 'Could not save your decision. Refresh the consent page and try again.';
  }
  revalidatePath('/patient/consent');
  revalidatePath('/patient/pending');
  revalidatePath('/researcher');
  if (data === 'accepted') redirect('/patient/diary/new');
  return 'Decline recorded. You can return to this page if you change your mind.';
}
