import writeExcel, { type Row } from 'write-excel-file/node';
import { durationMinutes, groupNprs, summarizeEpisodes, type EpisodeRecord } from '../diary/model.ts';
import type { Assessment, Response as QuestionnaireResponse, TreatmentWeek } from './records';

export type ExportParticipant = {
  id: string; subject_number: string; enrollment_date: string; digital_consent_at: string | null; status: string;
};
export type ResearchExport = {
  participants: ExportParticipant[];
  episodes: EpisodeRecord[];
  assessments: Assessment[];
  treatment: TreatmentWeek[];
  responses: (QuestionnaireResponse & { definition: { instrument: string; version: string } })[];
};

export function spreadsheetText(value: string) {
  // XLSX cells are strings. The prefix also protects downstream copying into CSV.
  const clean = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '');
  return (/^\s*[=+\-@]/.test(clean) ? "'" + clean : clean).slice(0, 32767);
}

export async function buildResearchWorkbook(data: ResearchExport) {
  const participants = data.participants.filter(participant => participant.status === 'active');
  const byId = new Map(participants.map(participant => [participant.id, participant.subject_number]));
  const episodes = data.episodes.filter(episode => byId.has(episode.participant_id));
  const assessments = data.assessments.filter(record => byId.has(record.participant_id));
  const byAssessment = new Map(assessments.map(assessment => [assessment.id, assessment]));
  const subject = (id: string) => byId.get(id) ?? '';
  const raw = data.responses.flatMap(response => {
    const assessment = byAssessment.get(response.assessment_id);
    if (!assessment) return [];
    return Object.entries(response.raw_answers).map(([field, value]) => ({
      instrument: response.definition.instrument,
      row: [subject(assessment.participant_id), assessment.timepoint, assessment.assessed_on,
        response.definition.instrument, response.definition.version, response.status, field,
        Array.isArray(value) ? JSON.stringify(value) : value] as Row,
    }));
  });

  const responseHeader = ['Subject', 'Timepoint', 'Assessment date', 'Instrument', 'Version', 'Status', 'Field', 'Raw answer'];
  const add = (name: string, header: Row, rows: Row[]) => ({
    sheet: name,
    data: [header, ...rows].map(row => row.map(value => typeof value === 'string' ? spreadsheetText(value) : value)),
  });
  return await writeExcel([
    add('Participants', ['Subject', 'Enrollment date (IST)', 'Status'],
      participants.map(p => [p.subject_number, p.enrollment_date, 'active'])),
    add('Enrollment and consent', ['Subject', 'Enrollment date (IST)', 'Consent recorded (UTC)'],
      participants.map(p => [p.subject_number, p.enrollment_date, p.digital_consent_at ? new Date(p.digital_consent_at).toISOString() : null])),
    add('Headache episodes', ['Subject', 'Episode ID', 'Headache date (IST)', 'Start (UTC)', 'End (UTC)', 'Raw NPRS', 'Medication taken', 'Triggers', 'Symptoms'],
      episodes.map(e => [subject(e.participant_id), e.id, e.headache_date, new Date(e.started_at).toISOString(),
        new Date(e.ended_at).toISOString(), e.intensity, e.medication_taken, e.triggers.join('; '), e.symptoms.join('; ')])),
    add('Medication records', ['Subject', 'Episode ID', 'Position', 'Medication', 'Dosage', 'Relief', 'Minutes until relief'],
      episodes.flatMap(e => e.headache_medications.map(m => [subject(e.participant_id), e.id, m.position,
        m.name, m.dosage, m.relief, m.minutes_to_relief]))),
    add('Episode outcomes', ['Subject', 'Episode ID', 'Duration (minutes)', 'Grouped NPRS (0–4)'],
      episodes.map(e => [subject(e.participant_id), e.id, durationMinutes(e), groupNprs(e.intensity)])),
    add('Headache summaries', ['Subject', 'Episodes', 'Recorded headache days', 'Mean NPRS', 'Mean duration (hours)', 'Triggers (counts)', 'Symptoms (counts)'],
      participants.map(p => {
        const summary = summarizeEpisodes(episodes.filter(e => e.participant_id === p.id));
        const counts = (items: typeof summary.triggers) => items.map(item => `${item.label} (${item.occurrences})`).join('; ');
        return [p.subject_number, summary.episodes, summary.days,
          summary.meanIntensity === null ? null : Number(summary.meanIntensity.toFixed(2)),
          summary.meanHours === null ? null : Number(summary.meanHours.toFixed(2)),
          counts(summary.triggers), counts(summary.symptoms)];
      })),
    add('Screening and assessment', ['Subject', 'Timepoint', 'Assessment date (IST)'],
      assessments.map(a => [subject(a.participant_id), a.timepoint, a.assessed_on])),
    add('Questionnaire responses', responseHeader, raw.filter(r => r.instrument !== 'initial-trigger-points').map(r => r.row)),
    add('Muscle measurements', responseHeader, raw.filter(r => r.instrument === 'initial-trigger-points').map(r => r.row)),
    add('Treatment records', ['Subject', 'Treatment week', 'Recorded date (IST)'],
      data.treatment.filter(t => byId.has(t.participant_id)).map(t => [subject(t.participant_id), t.week, t.recorded_on])),
    add('Notes', ['Item', 'Interpretation'], [
      ['Scope', 'Active assigned participants only. Withdrawn participants excluded.'],
      ['Diary coverage', 'Counts only recorded episodes. Missing days are unknown.'],
      ['Cross-midnight episodes', 'Descriptive summaries count the start date in Asia/Kolkata. Confirm before final analysis.'],
      ['Means', 'Arithmetic mean per recorded episode. Display/export rounding is two decimals.'],
      ['Grouped NPRS', 'Separate from functional headache severity.'],
      ['Clinical scores', 'Unconfirmed questionnaire scoring and longitudinal outcomes are not calculated.'],
    ]),
  ]).toBuffer();
}
