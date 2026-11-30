import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { resolveWorkspace } from '@/features/auth/access';
import { AddPatientForm } from '@/features/researcher/add-patient-form';
import { loadResearcherParticipants } from '@/features/researcher/participants';
import { ResearcherWorkspace } from '@/features/researcher/researcher-workspace';
import { readSupabaseConfig } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Researcher dashboard' };

export default async function ResearcherPage({ searchParams }: {
  searchParams: Promise<{ page?: string | string[]; tab?: string | string[] }>;
}) {
  if (!readSupabaseConfig()) redirect('/login');
  const supabase = await createSupabaseServerClient();
  const workspace = await resolveWorkspace(supabase);
  if (workspace !== '/researcher') redirect(workspace ?? '/login');

  const { page: requestedPage, tab } = await searchParams;
  const parsedPage = typeof requestedPage === 'string' && /^[0-9]+$/.test(requestedPage)
    ? Number(requestedPage) : 1;
  const page = parsedPage >= 1 && parsedPage <= 100_000 ? parsedPage : 1;
  const dashboard = await loadResearcherParticipants(supabase, page);
  if (dashboard && page > dashboard.pages) {
    const parameters = new URLSearchParams({ page: String(dashboard.pages) });
    if (tab === 'participants' || tab === 'add-patient') parameters.set('tab', tab);
    redirect(`/researcher?${parameters}`);
  }

  return (
    <ResearcherWorkspace dashboard={dashboard} page={page}>
      <AddPatientForm />
    </ResearcherWorkspace>
  );
}
