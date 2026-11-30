'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { parseDiaryEntries } from './parse';

export async function saveDiary(_previous: string | null, form: FormData): Promise<string> {
  const requestId = form.get('requestId');
  if (typeof requestId !== 'string' || !/^[0-9a-f-]{36}$/i.test(requestId)) {
    return 'Could not identify this submission. Reopen the form and try again.';
  }
  const parsed = parseDiaryEntries(form);
  if ('error' in parsed) return parsed.error;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('save_my_headache_batch', {
    request_id: requestId, entries: parsed.entries,
  }).single<{ episode_count: number; overlapping: boolean }>();
  if (error?.code === '42501') return 'An active patient enrollment is required to save episodes.';
  if (error || !data) return 'Could not confirm the save. Retry from this form to avoid creating duplicates.';
  revalidatePath('/patient/diary');
  revalidatePath('/researcher');
  redirect(`/patient/diary?saved=${data.episode_count}${data.overlapping ? '&overlap=1' : ''}`);
}
