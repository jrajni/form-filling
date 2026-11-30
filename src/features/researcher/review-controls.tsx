'use client';

import { Button, Checkbox, Stack, Text } from '@mantine/core';
import { useActionState } from 'react';
import { reviewParticipant } from './actions';

export function ReviewControls({ id, verified }: {
  id: string;
  verified: boolean;
}) {
  const [message, action, pending] = useActionState(reviewParticipant, null);
  return (
    <form action={action}>
      <Stack>
        <input type="hidden" name="participantId" value={id} />
        {!verified && (
          <>
            <Checkbox name="identityConfirmed" label="I verified this patient’s identity" />
            <Button type="submit" name="reviewAction" value="verify_identity" loading={pending}>
              Record identity verification
            </Button>
          </>
        )}
        {message && <Text role="status">{message}</Text>}
      </Stack>
    </form>
  );
}
