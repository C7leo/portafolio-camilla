export function formspreeEndpoint(value) {
  const url = value?.trim();
  return /^https:\/\/formspree\.io\/f\/[a-z0-9]+$/i.test(url ?? '') ? url : undefined;
}

export async function sendToFormspree(endpoint, values, origin, { timeout = 10_000, fetcher = fetch } = {}) {
  const headers = { Accept: 'application/json' };
  if (origin) headers.Referer = `${origin}/`;
  const signal = AbortSignal.timeout(timeout);

  try {
    const response = await fetcher(endpoint, {
      method: 'POST',
      headers,
      body: new URLSearchParams(values),
      redirect: 'manual',
      signal,
    });
    if (response.status === 404) return 'unavailable';
    if (response.status === 429) return 'rate-limited';
    if (response.status === 408 || response.status === 504) return 'timed-out';
    if (response.status >= 400 && response.status < 500) return 'rejected';
    if (!response.ok) return 'unconfirmed';

    const result = await response.json();
    if (!result || typeof result !== 'object') return 'unconfirmed';
    // Formspree's SDK recognizes a string `next` as the success acknowledgement.
    // An explicit rejection takes precedence and the redirect is never followed.
    if (result.ok === false || typeof result.error === 'string' ||
      (Array.isArray(result.errors) && result.errors.length)) return 'rejected';
    if (result.ok === true || (typeof result.next === 'string' && result.next.trim())) return 'confirmed';
  } catch {
    // A failed read or timed-out connection does not tell us whether the POST was accepted.
    if (signal.aborted) return 'timed-out';
  }
  return 'unconfirmed';
}
