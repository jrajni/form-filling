const loopbackHosts = ['localhost', '127.0.0.1', '[::1]'];

export function registrationOrigin(configured: string | undefined, mode: string, host: string | null) {
  const origin = configured?.trim();
  if (!origin && (mode !== 'development' || !host)) return null;

  try {
    const input = origin || `http://${host}`;
    const url = new URL(input);
    if (input !== url.origin && input !== `${url.origin}/`) return null;
    const local = loopbackHosts.includes(url.hostname);
    if (local) return mode === 'development' && ['http:', 'https:'].includes(url.protocol) ? url.origin : null;
    return origin && url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  }
}
