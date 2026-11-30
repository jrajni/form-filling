'use client';

import { Alert, Button, PasswordInput, Stack, Text } from '@mantine/core';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { invitationTokenFromHash, parseRegistrationRequest, type RegistrationRequest } from './request';

type Reply = { error?: string; maskedMobile?: string; next?: string };

async function sendRegistration(input: RegistrationRequest, signal?: AbortSignal): Promise<Reply> {
  const response = await fetch('/register/redeem', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(input),
    signal,
  });
  return await response.json() as Reply;
}

export function RegistrationForm() {
  const token = useRef<string | null | undefined>(undefined);
  const submitting = useRef(false);
  const [maskedMobile, setMaskedMobile] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (token.current === undefined) {
      token.current = invitationTokenFromHash(window.location.hash);
      if (window.location.hash) {
        history.replaceState(history.state, '', window.location.pathname + window.location.search);
      }
    }

    const controller = new AbortController();
    const result = token.current
      ? sendRegistration({ intent: 'inspect', token: token.current }, controller.signal)
      : Promise.resolve({ error: 'Open the original invitation link from your study researcher.' } as Reply);

    result.then(reply => {
      if (controller.signal.aborted) return;
      if (reply.maskedMobile) setMaskedMobile(reply.maskedMobile);
      else setError(reply.error ?? 'Could not check the invitation.');
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not check the invitation. Reopen the original link to try again.');
    });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token.current || submitting.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = fields.get('password');
    if (password !== fields.get('confirmation')) {
      setError('Passwords do not match.');
      return;
    }
    const request = parseRegistrationRequest({ intent: 'redeem', token: token.current, password });
    if (!request) {
      setError('Use at least 12 characters. Shorten the password if it contains many non-ASCII characters.');
      return;
    }

    submitting.current = true;
    setPending(true);
    setError('');
    try {
      const reply = await sendRegistration(request);
      if (reply.next === '/login' || reply.next === '/patient/diary/new') {
        token.current = null;
        form.reset();
        window.location.replace(reply.next);
        return;
      }
      setError(reply.error ?? 'Registration could not be confirmed. Contact the study researcher.');
    } catch {
      setError('Registration could not be confirmed. Contact the study researcher before retrying.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <Stack>
      {error && <Alert color="red" role="alert">{error}</Alert>}
      {!maskedMobile && !error && <Text role="status">Checking your invitation…</Text>}
      {maskedMobile && (
        <form method="post" onSubmit={submit}>
          <Stack>
            <Text>Assigned mobile number: {maskedMobile}</Text>
            <PasswordInput label="Create password" description="Use at least 12 characters."
              name="password" autoComplete="new-password" minLength={12} maxLength={72} required />
            <PasswordInput label="Confirm password" name="confirmation"
              autoComplete="new-password" minLength={12} maxLength={72} required />
            <Button type="submit" loading={pending}>Create account</Button>
          </Stack>
        </form>
      )}
    </Stack>
  );
}
