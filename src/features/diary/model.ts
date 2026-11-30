export const maxEpisodes = 12;
export const maxMedications = 10;
// Examples printed in Patient's Data collection form with headache diary, page 9.
export const diaryTriggers = ['Stress', 'Lack of sleep', 'Excessive sleep', 'Dehydration', 'Hunger', 'Sunlight',
  'Food', 'Weather change', 'Bright light', 'Loud noise'] as const;
export const diarySymptoms = ['Nausea', 'Vomiting', 'Dizziness', 'Fatigue', 'Photophobia', 'Phonophobia',
  'Neck pain', 'Eye pain'] as const;

export type MedicationInput = {
  name: string;
  dosage: string;
  relief: boolean | null;
  minutesToRelief: number | null;
};
export type EpisodeInput = {
  startedAt: string;
  endedAt: string;
  intensity: number;
  medicationTaken: boolean;
  medications: MedicationInput[];
  triggers: string[];
  symptoms: string[];
};
export type EpisodeRecord = {
  id: string;
  participant_id: string;
  headache_date: string;
  started_at: string;
  ended_at: string;
  intensity: number;
  medication_taken: boolean;
  triggers: string[];
  symptoms: string[];
  headache_medications: (Omit<MedicationInput, 'minutesToRelief'> & { position: number; minutes_to_relief: number | null })[];
};

export function parseIndiaDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const day = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(+day) || day.toISOString().slice(0, 10) !== date) return null;
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}

export function indiaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => parts.find(part => part.type === type)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

const indiaTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function diaryTimeMaximum(date: string, now: Date) {
  return date === indiaDate(now) ? indiaTime.format(now) : undefined;
}

const indiaDateTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});

export function displayIndiaTime(timestamp: string) {
  return indiaDateTime.format(new Date(timestamp));
}

export function groupNprs(intensity: number) {
  if (intensity === 0) return 0;
  return intensity === 10 ? 4 : Math.ceil(intensity / 3);
}

export function durationMinutes(episode: Pick<EpisodeRecord, 'started_at' | 'ended_at'>) {
  return (Date.parse(episode.ended_at) - Date.parse(episode.started_at)) / 60_000;
}

export function overlappingEpisodeIds(episodes: EpisodeRecord[]) {
  const flagged = new Set<string>();
  let latestEnd: EpisodeRecord | undefined;
  for (const episode of episodes.toSorted((left, right) => Date.parse(left.started_at) - Date.parse(right.started_at))) {
    if (latestEnd && Date.parse(latestEnd.ended_at) > Date.parse(episode.started_at)) {
      flagged.add(latestEnd.id);
      flagged.add(episode.id);
    }
    if (!latestEnd || Date.parse(episode.ended_at) > Date.parse(latestEnd.ended_at)) latestEnd = episode;
  }
  return flagged;
}

export function summarizeEpisodes(episodes: EpisodeRecord[]) {
  const count = episodes.length;
  const frequency = (field: 'triggers' | 'symptoms') => {
    const counts = new Map<string, number>();
    for (const episode of episodes) {
      for (const value of new Set(episode[field].map(item => item.trim().toLowerCase()).filter(Boolean))) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
    }
    return Array.from(counts, ([label, occurrences]) => ({ label, occurrences }))
      .sort((left, right) => right.occurrences - left.occurrences || left.label.localeCompare(right.label));
  };

  return {
    episodes: count,
    days: new Set(episodes.map(episode => episode.headache_date)).size,
    meanIntensity: count ? episodes.reduce((sum, episode) => sum + episode.intensity, 0) / count : null,
    meanHours: count ? episodes.reduce((sum, episode) => sum + durationMinutes(episode), 0) / (count * 60) : null,
    triggers: frequency('triggers'),
    symptoms: frequency('symptoms'),
  };
}
