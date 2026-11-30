import { Paper, Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { RegistrationForm } from '@/features/registration/registration-form';

export const metadata: Metadata = {
  title: 'Patient registration',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <Paper component="section" withBorder radius="lg" p="lg" maw={440} mx="auto">
      <Stack>
        <Title order={1}>Patient registration</Title>
        <RegistrationForm />
      </Stack>
    </Paper>
  );
}
