import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { test } from 'node:test';
import { diaryTimeMaximum, groupNprs, indiaDate, overlappingEpisodeIds, parseIndiaDateTime, summarizeEpisodes } from '../src/features/diary/model.ts';
import { parseDiaryEntries } from '../src/features/diary/parse.ts';
import { buildResearchWorkbook } from '../src/features/research/workbook.ts';

const episodes = [['08:00', '10:00', 4], ['13:00', '14:30', 7], ['19:00', '22:00', 9]].map(([start, end, intensity], index) => ({
  id: `E-${index}`, participant_id: 'active', headache_date: '2026-11-30',
  started_at: parseIndiaDateTime('2026-11-30', start), ended_at: parseIndiaDateTime('2026-11-30', end),
  intensity, medication_taken: false, triggers: ['Stress', 'stress'], symptoms: [], headache_medications: [],
}));
test('same-day episodes and cross-midnight times preserve IST dates and denominators', () => {
  assert.equal(episodes[0].started_at, '2026-11-30T02:30:00.000Z');
  assert.equal(indiaDate(new Date('2026-11-30T20:00:00Z')), '2026-12-01');
  assert.equal(parseIndiaDateTime('2026-02-30', '02:00'), null);
  const summary = summarizeEpisodes(episodes);
  assert.equal(summary.episodes, 3);
  assert.equal(summary.days, 1);
  assert.deepEqual([...overlappingEpisodeIds([...episodes, { ...episodes[0], id: 'duplicate-time' }])], ['E-0', 'duplicate-time']);
  assert.equal(summary.meanIntensity.toFixed(2), '6.67');
  assert.equal(summary.meanHours.toFixed(2), '2.17');
  assert.deepEqual(summary.triggers, [{ label: 'stress', occurrences: 3 }]);
  assert.deepEqual(Array.from({ length: 11 }, (_, n) => groupNprs(n)), [0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4]);
});

test('parses overnight diary entries and multiple medication doses without future dates', () => {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    'headache-date': '2026-11-30', episode: '1', 'episode-1-start': '23:00', 'episode-1-end-date': '2026-12-01',
    'episode-1-end': '01:00', 'episode-1-intensity': '6', 'episode-1-medication': 'yes',
    'episode-1-med-1-name': 'Synthetic A', 'episode-1-med-1-dosage': '1 test unit',
    'episode-1-med-1-relief': 'yes', 'episode-1-med-1-hours': '1.5',
    'episode-1-med-2-name': 'Synthetic B', 'episode-1-med-2-dosage': '1 test unit',
  })) form.set(key, value);
  form.append('episode-1-medications', '1');
  form.append('episode-1-medications', '2');
  form.append('episode-1-triggers-choice', 'Stress');
  const parsed = parseDiaryEntries(form, Date.parse('2026-12-01T00:00:00Z'));
  assert.equal(parsed.entries[0].medications.length, 2);
  assert.equal(parsed.entries[0].medications[0].minutesToRelief, 90);
  assert.deepEqual(parsed.entries[0].triggers, ['Stress']);
  assert.match(parseDiaryEntries(form, Date.parse('2026-11-30T18:00:00Z')).error, /cannot be in the future/);
  form.set('episode-1-end-date', '2026-11-30');
  assert.match(parseDiaryEntries(form, Date.parse('2026-12-01T00:00:00Z')).error, /must be after start/);
});

function xmlEntries(buffer) {
  const bytes = Buffer.from(buffer);
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let cursor = bytes.readUInt32LE(end + 16);
  const entries = {};
  for (let i = 0; i < bytes.readUInt16LE(end + 10); i++) {
    const nameLength = bytes.readUInt16LE(cursor + 28);
    const name = bytes.toString('utf8', cursor + 46, cursor + 46 + nameLength);
    const offset = bytes.readUInt32LE(cursor + 42);
    const start = offset + 30 + bytes.readUInt16LE(offset + 26) + bytes.readUInt16LE(offset + 28);
    const payload = bytes.subarray(start, start + bytes.readUInt32LE(cursor + 20));
    entries[name] = (bytes.readUInt16LE(cursor + 10) === 8 ? inflateRawSync(payload) : payload).toString();
    cursor += 46 + nameLength + bytes.readUInt16LE(cursor + 30) + bytes.readUInt16LE(cursor + 32);
  }
  return entries;
}

test('writes XLSX values as text, excludes withdrawn participants, and exports distinct days', async () => {
  const xlsx = await buildResearchWorkbook({
    participants: [
      { id: 'active', subject_number: '=FORMULA()', enrollment_date: '2026-11-29', digital_consent_at: null, status: 'active' },
      { id: 'withdrawn', subject_number: 'PRIVATE-WITHDRAWN', enrollment_date: '2026-11-29', digital_consent_at: null, status: 'withdrawn' },
    ],
    episodes: [...episodes, { ...episodes[0], participant_id: 'withdrawn', id: 'WITHDRAWN-EPISODE' }],
    assessments: [], treatment: [], responses: [],
  });
  const entries = xmlEntries(xlsx);
  const workbook = Object.values(entries).join('\n');
  assert.match(entries['xl/workbook.xml'], /Headache summaries/);
  assert.match(workbook, /(?:&apos;|&#39;|')=FORMULA\(\)/);
  assert.doesNotMatch(workbook, /<f[ >]|PRIVATE-WITHDRAWN|WITHDRAWN-EPISODE/);
  assert.match(entries['xl/worksheets/sheet6.xml'], /<v>6\.67<\/v>/);
  assert.match(entries['xl/worksheets/sheet6.xml'], /<v>2\.17<\/v>/);
});

test('uses the current IST time as the picker maximum only on the current date', () => {
  const now = new Date('2026-11-30T09:44:20Z');
  assert.equal(diaryTimeMaximum('2026-11-30', now), '15:14');
  assert.equal(diaryTimeMaximum('2026-11-29', now), undefined);
  assert.equal(diaryTimeMaximum('2026-12-01', new Date('2026-11-30T18:35:00Z')), '00:05');
});
