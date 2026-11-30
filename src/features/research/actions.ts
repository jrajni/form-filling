'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isParticipantId } from '@/features/researcher/onboarding-stage';
import { parseIndiaDateTime } from '@/features/diary/model';
import type { InstrumentVersion } from './records';

export async function saveResearchDate(_previous: string | null, form: FormData): Promise<string> {
  const participant = form.get('participantId');
  const kind = form.get('kind');
  const period = form.get('period');
  const date = form.get('actualDate');
  if (!isParticipantId(participant) || typeof period !== 'string' || typeof date !== 'string' ||
      !parseIndiaDateTime(date, '00:00') || (kind !== 'assessment' && kind !== 'treatment')) return 'Check the date and period.';

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('record_research_date', {
    target_id: participant, record_kind: kind, period, actual_date: date,
  });
  if (error) return 'Could not save the date. Check the active enrollment and enter a valid date.';
  revalidatePath(`/researcher/participants/${participant}`);
  return 'Date saved.';
}

export async function saveQuestionnaire(_previous: string | null, form: FormData): Promise<string> {
  const assessment = form.get('assessmentId');
  const version = form.get('versionId');
  const kind = form.get('completion');
  if (!isParticipantId(assessment) || !isParticipantId(version) || (kind !== 'draft' && kind !== 'completed')) {
    return 'Invalid questionnaire submission.';
  }
  const supabase = await createSupabaseServerClient();
  const [{ data: definition }, { data: assessmentRecord }] = await Promise.all([
    supabase.from('research_questionnaire_versions').select('id,sections').eq('id', version).maybeSingle<InstrumentVersion>(),
    supabase.from('research_assessments').select('participant_id').eq('id', assessment).maybeSingle<{ participant_id: string }>(),
  ]);
  if (!definition || !assessmentRecord) return 'This questionnaire or assessment is unavailable.';
  const answers: Record<string, string | number | string[]> = Object.create(null);
  for (const section of definition.sections) {
    for (const question of section.questions) {
      if (question.type === 'multiple') {
        const selected = form.getAll(`answer-${question.id}`);
        const values = selected.filter((item): item is string => typeof item === 'string' && !!question.options?.includes(item));
        if (values.length !== selected.length || (kind === 'completed' && question.required && !values.length)) {
          return 'Check the questionnaire answers.';
        }
        if (values.length) answers[question.id] = [...new Set(values)];
        continue;
      }
      const raw = form.get(`answer-${question.id}`);
      if (typeof raw !== 'string' || !raw.trim()) {
        if (kind === 'completed' && question.required) return 'Complete all required answers.';
        continue;
      }
      const answer = question.type === 'number' ? Number(raw) : raw;
      if ((typeof answer === 'number' && (!Number.isFinite(answer) ||
          (question.minimum !== undefined && answer < question.minimum) ||
          (question.maximum !== undefined && answer > question.maximum) ||
          (question.integer && !Number.isInteger(answer)))) ||
          (question.type === 'choice' && !question.options?.includes(raw))) return 'Check the questionnaire answers.';
      answers[question.id] = answer;
    }
  }
  const { error } = await supabase.rpc('record_questionnaire_response', {
    target_assessment: assessment, target_version: version, answers, completion: kind,
  });
  if (error) return 'Could not save this response. Confirm the enrollment, timepoint, and answers.';
  revalidatePath(`/researcher/participants/${assessmentRecord.participant_id}`);
  return kind === 'draft' ? 'Draft saved.' : 'Questionnaire responses saved.';
}
