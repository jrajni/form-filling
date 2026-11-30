import { resolveWorkspace } from '@/features/auth/access';
import { loadEpisodes } from '@/features/diary/queries';
import type { Assessment, Response as QuestionnaireResponse, TreatmentWeek } from '@/features/research/records';
import { buildResearchWorkbook, type ExportParticipant, type ResearchExport } from '@/features/research/workbook';
import { readSupabaseConfig } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const pageSize = 100;

async function collect<T>(page: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const records: T[] = [];
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await page(start, start + pageSize - 1);
    if (error || !data) throw new Error('Export data unavailable');
    records.push(...data);
    if (data.length < pageSize) return records;
  }
}

export async function GET() {
  if (!readSupabaseConfig()) return new Response('Export unavailable.', { status: 503, headers: privateHeaders });
  const supabase = await createSupabaseServerClient();
  if (await resolveWorkspace(supabase) !== '/researcher') {
    return new Response('Researcher access required.', { status: 403, headers: privateHeaders });
  }
  try {
    const participants = await collect<ExportParticipant>((start, end) => supabase.from('participants')
      .select('id,subject_number,enrollment_date,digital_consent_at,status').eq('status', 'active')
      .order('id').range(start, end).returns<ExportParticipant[]>());
    const data: ResearchExport = { participants, episodes: [], assessments: [], treatment: [], responses: [] };
    const participantIds = participants.map(participant => participant.id);

    for (let index = 0; index < participantIds.length; index += 40) {
      const ids = participantIds.slice(index, index + 40);
      const [episodes, assessments, treatment] = await Promise.all([
        loadEpisodes(supabase, { participantIds: ids }),
        collect<Assessment>((start, end) => supabase.from('research_assessments')
          .select('id,participant_id,timepoint,assessed_on').in('participant_id', ids).order('id').range(start, end)
          .returns<Assessment[]>()),
        collect<TreatmentWeek>((start, end) => supabase.from('research_treatment_weeks')
          .select('participant_id,week,recorded_on').in('participant_id', ids)
          .order('participant_id').order('week').range(start, end).returns<TreatmentWeek[]>()),
      ]);
      if (!episodes) throw new Error('Could not load episodes');
      data.episodes.push(...episodes);
      data.assessments.push(...assessments);
      data.treatment.push(...treatment);
    }

    const assessmentIds = data.assessments.map(assessment => assessment.id);
    type WorkbookResponse = QuestionnaireResponse & { definition: { instrument: string; version: string } };
    for (let index = 0; index < assessmentIds.length; index += 40) {
      const ids = assessmentIds.slice(index, index + 40);
      const responses = await collect<WorkbookResponse>((start, end) => supabase.from('research_questionnaire_responses')
        .select('assessment_id,version_id,status,raw_answers,recorded_at,definition:research_questionnaire_versions!inner(instrument,version)')
        .in('assessment_id', ids).order('assessment_id').order('version_id')
        .range(start, end).returns<WorkbookResponse[]>());
      data.responses.push(...responses);
    }
    const workbook = await buildResearchWorkbook(data);
    const { data: audited, error } = await supabase.rpc('record_research_export', { participant_ids: participantIds });
    if (error || audited !== true) throw new Error('Could not confirm export scope');
    return new Response(new Uint8Array(workbook), { headers: {
      ...privateHeaders,
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="physioresearch-analysis.xlsx"',
    } });
  } catch {
    return new Response('Could not export research data. Refresh the dashboard and try again.', {
      status: 503, headers: privateHeaders,
    });
  }
}
