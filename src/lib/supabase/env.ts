export function readSupabaseConfig() {
  // Next.js inlines direct NEXT_PUBLIC_ references in the browser bundle.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url && !publishableKey) return null;

  const parsed = url && URL.canParse(url) ? new URL(url) : null;
  const localHost = parsed && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);

  if (
    !parsed ||
    parsed.hostname === 'your-project-ref.supabase.co' ||
    (parsed.protocol !== 'https:' && !(localHost && parsed.protocol === 'http:')) ||
    parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash
  ) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL must be a valid Supabase project origin.');
  }

  if (!publishableKey || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey) ||
      publishableKey === 'sb_publishable_replace_me') {
    throw new Error('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must contain a Supabase publishable key.');
  }

  return { url: parsed.origin, publishableKey };
}

export function requireSupabaseConfig() {
  const config = readSupabaseConfig();
  if (!config) {
    throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  }
  return config;
}

export const supabaseCookieOptions = {
  name: 'physioresearch-auth',
  path: '/',
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
} as const;
