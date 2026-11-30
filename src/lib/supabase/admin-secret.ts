export function requireSupabaseAdminSecret() {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!secret || !/^sb_secret_[A-Za-z0-9_-]+$/.test(secret) || secret === 'sb_secret_replace_me') {
    throw new Error('Set SUPABASE_SECRET_KEY for trusted Supabase admin operations.');
  }
  return secret;
}
