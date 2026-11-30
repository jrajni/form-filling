export const onboardingStages = {
  invited: { label: 'Invited', color: 'blue' },
  registered: { label: 'Awaiting consent', color: 'yellow' },
  awaiting_consent: { label: 'Awaiting consent', color: 'yellow' },
  awaiting_approval: { label: 'Consent recorded', color: 'indigo' },
  active: { label: 'Active', color: 'teal' },
  withdrawn: { label: 'Withdrawn', color: 'gray' },
} as const;

export type OnboardingStage = keyof typeof onboardingStages;

export const dashboardStages = [
  { label: 'Invited', stages: ['invited'] },
  { label: 'Awaiting consent', stages: ['registered', 'awaiting_consent'] },
  { label: 'Consent recorded', stages: ['awaiting_approval'] },
  { label: 'Active', stages: ['active'] },
  { label: 'Withdrawn', stages: ['withdrawn'] },
] as const satisfies ReadonlyArray<{ label: string; stages: readonly OnboardingStage[] }>;

const participantIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isParticipantId(value: unknown): value is string {
  return typeof value === 'string' && participantIdPattern.test(value);
}
