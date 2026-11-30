import { diarySymptoms, diaryTriggers, maxEpisodes, maxMedications, parseIndiaDateTime, type EpisodeInput, type MedicationInput } from './model.ts';

export function parseDiaryEntries(form: FormData, now = Date.now()): { entries: EpisodeInput[] } | { error: string } {
  const ids = form.getAll('episode');
  if (ids.length < 1 || ids.length > maxEpisodes || new Set(ids).size !== ids.length) {
    return { error: 'Add between 1 and 12 episodes.' };
  }

  const read = (name: string) => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const entries: EpisodeInput[] = [];
  for (const [index, id] of ids.entries()) {
    if (typeof id !== 'string' || !/^\d+$/.test(id)) return { error: 'Invalid episode.' };
    const prefix = `episode-${id}`;
    const invalid = (message: string) => ({ error: `Episode ${index + 1}: ${message}` });
    const startedAt = parseIndiaDateTime(read('headache-date'), read(`${prefix}-start`));
    const endedAt = parseIndiaDateTime(read(`${prefix}-end-date`) || read('headache-date'), read(`${prefix}-end`));
    if (!startedAt || !endedAt) return invalid('Enter a valid start and end date and time.');
    if (endedAt <= startedAt) return invalid('End time must be after start time.');
    if (Date.parse(endedAt) > now) return invalid('End time cannot be in the future. Check AM/PM (IST).');
    const rawIntensity = read(`${prefix}-intensity`);
    if (!/^(?:[0-9]|10)$/.test(rawIntensity)) return invalid('Choose a pain intensity from 0 to 10.');
    const medication = read(`${prefix}-medication`);
    if (medication !== 'yes' && medication !== 'no') return invalid('Choose whether medication was taken.');
    const medications: MedicationInput[] = [];
    if (medication === 'yes') {
      const medicationIds = form.getAll(`${prefix}-medications`);
      if (!medicationIds.length || medicationIds.length > maxMedications || new Set(medicationIds).size !== medicationIds.length) {
        return invalid('Add between 1 and 10 medication records.');
      }
      for (const medId of medicationIds) {
        if (typeof medId !== 'string' || !/^\d+$/.test(medId)) return invalid('Invalid medication record.');
        const med = `${prefix}-med-${medId}`;
        const name = read(`${med}-name`);
        const dosage = read(`${med}-dosage`);
        if (!name || name.length > 160 || !dosage || dosage.length > 120) {
          return invalid('Enter the name and dosage for each medication.');
        }
        const relief = read(`${med}-relief`);
        if (relief && relief !== 'yes' && relief !== 'no') return invalid('Choose a valid relief response.');
        const hours = read(`${med}-hours`);
        const minutes = hours ? Math.round(Number(hours) * 60) : null;
        if (hours && (relief !== 'yes' || !/^\d+(?:\.\d+)?$/.test(hours) ||
            minutes === null || !Number.isSafeInteger(minutes) || minutes > 9999999)) {
          return invalid('Enter hours until relief only when relief was reported.');
        }
        medications.push({ name, dosage, relief: relief ? relief === 'yes' : null, minutesToRelief: minutes });
      }
    }
    const items = (field: string, options: readonly string[]) => Array.from(new Set([
      ...form.getAll(`${prefix}-${field}-choice`).filter((value): value is string => typeof value === 'string' && options.includes(value)),
      ...read(`${prefix}-${field}`).split(/\r?\n/).map(value => value.trim()).filter(Boolean),
    ]));
    const triggers = items('triggers', diaryTriggers);
    const symptoms = items('symptoms', diarySymptoms);
    if ([triggers, symptoms].some(values => values.length > 20 || values.some(value => value.length > 120))) {
      return invalid('Enter at most 20 triggers and 20 symptoms, with one short item per line.');
    }
    entries.push({ startedAt, endedAt, intensity: Number(rawIntensity), medicationTaken: medication === 'yes', medications, triggers, symptoms });
  }
  return { entries };
}
