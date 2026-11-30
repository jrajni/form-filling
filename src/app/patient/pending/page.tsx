import { redirect } from 'next/navigation';
import { requireWorkspace } from '@/features/auth/access';

export default async function PendingEnrollmentPage() {
  await requireWorkspace('/patient/pending');
  redirect('/patient/diary/new');
}
