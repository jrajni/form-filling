export type RegistrationRequest =
  | { intent: 'inspect'; token: string }
  | { intent: 'redeem'; token: string; password: string };

export function isInvitationToken(token: unknown): token is string {
  return typeof token === 'string' && token.length === 43 && /^[A-Za-z0-9_-]+$/.test(token);
}

export function parseRegistrationRequest(data: unknown): RegistrationRequest | null {
  if (!data || typeof data !== 'object' || !('token' in data) || !isInvitationToken(data.token)) return null;
  if (!('intent' in data)) return null;
  if (data.intent === 'inspect') return { intent: data.intent, token: data.token };
  if (data.intent === 'redeem' && 'password' in data && typeof data.password === 'string' &&
      data.password.length >= 12 && new TextEncoder().encode(data.password).length <= 72) {
    return { intent: data.intent, token: data.token, password: data.password };
  }
  return null;
}

export function invitationTokenFromHash(hash: string) {
  const values = new URLSearchParams(hash.replace(/^#/, '')).getAll('token');
  return values.length === 1 && isInvitationToken(values[0]) ? values[0] : null;
}
