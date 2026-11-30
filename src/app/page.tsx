import { redirect } from 'next/navigation';
import { getWorkspace } from '@/features/auth/access';

export default async function HomePage() {
  redirect(await getWorkspace() ?? '/login');
}
