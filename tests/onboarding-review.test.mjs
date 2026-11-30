import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dashboardStages, isParticipantId, onboardingStages } from '../src/features/researcher/onboarding-stage.ts';

test('combines both legacy pre-consent stages under Awaiting consent', () => {
  const waiting = dashboardStages.find(stage => stage.label === 'Awaiting consent');
  assert.deepEqual(waiting.stages, ['registered', 'awaiting_consent']);
  assert.equal(onboardingStages.registered.label, onboardingStages.awaiting_consent.label);
  assert.equal(dashboardStages.some(stage => stage.label === 'Awaiting approval'), false);
});

test('validates participant IDs for researcher detail routes', () => {
  assert.equal(isParticipantId('75df9ad6-56a0-4101-bf34-ce69ac521201'), true);
  assert.equal(isParticipantId('not-an-id'), false);
  assert.equal(isParticipantId(null), false);
});
