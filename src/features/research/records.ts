import 'server-only';

import type { SignedInClient } from '@/features/diary/queries';

export const timepoints = { baseline: 'Baseline', week_3: 'Week 3', week_6: 'Week 6' } as const;
export type Assessment = {
  id: string; participant_id: string; timepoint: keyof typeof timepoints; assessed_on: string;
};
export type TreatmentWeek = { participant_id: string; week: number; recorded_on: string };
export type Question = {
  id: string; label: string; type: 'text' | 'number' | 'choice' | 'multiple'; required?: boolean; options?: string[];
  minimum?: number; maximum?: number; integer?: boolean;
};
export type InstrumentVersion = {
  id: string; instrument: string; version: string; source_reference: string;
  sections: { title: string; questions: Question[] }[];
};
export type Response = {
  assessment_id: string; version_id: string; status: string; recorded_at: string;
  raw_answers: Record<string, string | number | string[]>;
};

export async function loadResearchRecords(supabase: SignedInClient, participantId: string) {
  const [assessments, treatments, definitions] = await Promise.all([
    supabase.from('research_assessments').select('id,participant_id,timepoint,assessed_on')
      .eq('participant_id', participantId).returns<Assessment[]>(),
    supabase.from('research_treatment_weeks').select('participant_id,week,recorded_on')
      .eq('participant_id', participantId).order('week').returns<TreatmentWeek[]>(),
    supabase.from('research_questionnaire_versions').select('id,instrument,version,source_reference,sections')
      .order('instrument').returns<InstrumentVersion[]>(),
  ]);

  if (assessments.error || treatments.error || definitions.error) return null;
  const results = assessments.data ?? [];
  const responses = results.length ? await supabase.from('research_questionnaire_responses')
    .select('assessment_id,version_id,status,raw_answers,recorded_at')
    .in('assessment_id', results.map(assessment => assessment.id)).returns<Response[]>() : null;
  if (responses?.error) return null;

  return { assessments: results, treatments: treatments.data ?? [], definitions: definitions.data ?? [], responses: responses?.data ?? [] };
}
