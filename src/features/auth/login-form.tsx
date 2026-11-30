'use client';

import { Alert, Button, PasswordInput, Stack } from '@mantine/core';
import { useActionState } from 'react';
import { signIn } from './actions';
import { IndianMobileInput } from './indian-mobile-input';

export function LoginForm() {
  const [error, formAction, pending] = useActionState(signIn, null);

  return (
    <form action={formAction}>
      <Stack gap="md">
        <IndianMobileInput autoComplete="username" />
        <PasswordInput
          autoComplete="current-password"
          label="Password"
          name="password"
          required
          size="md"
        />
        {error && <Alert color="red" role="alert">{error}</Alert>}
        <Button color="teal" fullWidth loading={pending} size="md" type="submit">Sign in</Button>
      </Stack>
    </form>
  );
}
