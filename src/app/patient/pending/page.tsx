import { redirect } from 'next/navigation';
import { requireWorkspace } from '@/features/auth/access';

export default async function PendingEnrollmentRedirect() {
  await requireWorkspace('/patient/pending');
  redirect('/patient/consent');
}
