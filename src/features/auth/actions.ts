'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { readSupabaseConfig, supabaseCookieOptions } from '@/lib/supabase/env';
import { INDIAN_MOBILE_ERROR, normalizeIndianMobileNumber } from './phone';
import { resolveWorkspace } from './access';

const signInError = 'Unable to sign in. Check your details or contact the study researcher.';

export async function signIn(_previous: string | null, formData: FormData): Promise<string | null> {
  const rawPhone = formData.get('phone');
  const password = formData.get('password');
  const phone = typeof rawPhone === 'string' ? normalizeIndianMobileNumber(rawPhone) : null;

  if (!phone) return INDIAN_MOBILE_ERROR;
  if (typeof password !== 'string' || !password) return 'Enter your password.';
  if (!readSupabaseConfig()) return 'Sign-in is currently unavailable. Contact the study researcher.';

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ phone, password });
  if (error) return signInError;

  const workspace = await resolveWorkspace(supabase);
  if (!workspace) {
    await supabase.auth.signOut({ scope: 'local' });
    return signInError;
  }
  redirect(workspace);
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    // Supabase may leave its cookies intact when the Auth service is unreachable.
    const cookieStore = await cookies();
    const sessionName = supabaseCookieOptions.name;
    for (const { name } of cookieStore.getAll()) {
      if (name === sessionName || name.startsWith(`${sessionName}.`)) {
        cookieStore.delete(name);
      }
    }
  }
  redirect('/login');
}
