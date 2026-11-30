import { redirect } from 'next/navigation';
import { requireWorkspace } from '@/features/auth/access';

export default async function PatientPage() {
  await requireWorkspace('/patient');
  redirect('/patient/diary/new');
}
