import { Alert, Button, Paper, Stack, Text, Title } from '@mantine/core';
import { redirect } from 'next/navigation';
import { resolveWorkspace } from '@/features/auth/access';
import { ConsentForm } from '@/features/patient/consent/consent-form';
import { loadConsent } from '@/features/patient/consent/consent';
import { readSupabaseConfig } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function ConsentPage() {
  if (!readSupabaseConfig()) redirect('/login');
  const supabase = await createSupabaseServerClient();
  const workspace = await resolveWorkspace(supabase);
  if (workspace !== '/patient' && workspace !== '/patient/pending') redirect(workspace ?? '/login');
  const { data: document, error } = await loadConsent(supabase);

  return (
    <Stack>
      {workspace === '/patient' && (
        <Button component="a" href="/patient/diary" variant="outline" w="fit-content">Back to diary</Button>
      )}
      <Title order={1}>Informed consent</Title>
      {error || !document ? (
        <Alert color={error ? 'red' : 'blue'}>
          {error ? 'Could not load consent. Try again later.' : 'An approved consent document is not available for this enrollment.'}
        </Alert>
      ) : (
        <>
          <Text>Participant: {document.participant_name ?? 'Name unavailable'}</Text>
          <Text>Version {document.document_version} · {document.source_reference}</Text>
          <Paper withBorder p="md" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{document.content}</Paper>
          {document.document_version === 'diary-consent-v1' && (
            <Button component="a" href="/patient/consent/source" variant="outline" w="fit-content">
              Open original consent PDF
            </Button>
          )}
          {document.accepted_at ? (
            <Alert color="teal">
              Accepted {new Intl.DateTimeFormat('en-IN', {
                dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
              }).format(new Date(document.accepted_at))} IST. You can return to this copy or print it from your browser.
            </Alert>
          ) : <ConsentForm documentId={document.document_id} />}
        </>
      )}
    </Stack>
  );
}
