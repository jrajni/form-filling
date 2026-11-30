'use client';

import { Button, Checkbox, Group, Stack, Text } from '@mantine/core';
import { useActionState } from 'react';
import { submitConsent } from './actions';

export function ConsentForm({ documentId }: { documentId: string }) {
  const [message, action, pending] = useActionState(submitConsent, null);

  return (
    <form action={action}>
      <Stack>
        <Text size="sm">For this demonstration, submit consent using the checkbox. Signature and witness fields in the original form are deferred.</Text>
        <input type="hidden" name="documentId" value={documentId} />
        <Checkbox name="confirmed" required label="I agree to the informed consent document shown above." />
        <Group>
          <Button type="submit" name="decision" value="accepted" loading={pending}>Submit consent</Button>
          <Button type="submit" name="decision" value="declined" variant="outline" formNoValidate disabled={pending}>
            Decline
          </Button>
        </Group>
        {message && <Text role="status">{message}</Text>}
      </Stack>
    </form>
  );
}
