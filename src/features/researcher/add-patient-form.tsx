'use client';

import { Alert, Button, Group, Paper, Stack, Text, TextInput, Title } from '@mantine/core';
import { useActionState, useState } from 'react';
import { IndianMobileInput } from '@/features/auth/indian-mobile-input';
import { addPatient, type AddPatientState } from './actions';

function RegistrationLink({ invitation }: { invitation: Extract<AddPatientState, { status: 'success' }> }) {
  const [feedback, setFeedback] = useState('');
  const registrationUrl = typeof window === 'undefined'
    ? null
    : new URL(invitation.registrationPath, window.location.origin);
  const url = registrationUrl?.href ?? invitation.registrationPath;
  const localOnly = registrationUrl && ['localhost', '127.0.0.1', '[::1]'].includes(registrationUrl.hostname);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback('Link copied.');
    } catch {
      setFeedback('Automatic copying is unavailable. Select and copy the link below.');
    }
  }

  return (
    <Alert color="teal" title={`Patient ${invitation.subjectNumber} added`}>
      <Stack gap="sm">
        <Text size="sm">
          Expires {new Intl.DateTimeFormat('en-IN', {
            dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
          }).format(new Date(invitation.expiresAt))} IST. Share this link privately with the intended patient.
        </Text>
        {localOnly && (
          <Text size="sm">This localhost link only opens on the device running PhysioResearch. Use an HTTPS deployment to share an invitation with another device.</Text>
        )}
        <TextInput label="Registration link" readOnly value={url} onFocus={event => event.currentTarget.select()} />
        <Group>
          <Button size="xs" onClick={copyLink}>Copy link</Button>
          <Text role="status" size="sm">{feedback}</Text>
        </Group>
      </Stack>
    </Alert>
  );
}

export function AddPatientForm() {
  const [state, formAction, pending] = useActionState(addPatient, { status: 'idle' });
  return (
    <Paper withBorder radius="md" p="md">
      <Stack>
        <Title order={2} size="h3">Add patient</Title>
        <form action={formAction}>
          <Stack>
            <TextInput label="Full name" name="fullName" autoComplete="off" required maxLength={120} />
            <IndianMobileInput autoComplete="off" />
            {state.status === 'error' && <Alert color="red" role="alert">{state.message}</Alert>}
            <Button type="submit" loading={pending}>Generate registration link</Button>
          </Stack>
        </form>
        {state.status === 'success' && <RegistrationLink key={state.subjectNumber} invitation={state} />}
      </Stack>
    </Paper>
  );
}
