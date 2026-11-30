import { Alert, Title } from '@mantine/core';

export function PatientWorkspace() {
  return (
    <>
      <Title order={1}>Patient workspace</Title>
      <Alert mt="lg" color="teal">The headache diary will be added in a later milestone.</Alert>
    </>
  );
}
