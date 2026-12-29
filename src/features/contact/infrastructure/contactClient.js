export const contactEndpoint = '/api/contact';

export async function sendContactMessage(data) {
  if (navigator.onLine === false) return 'offline';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18_000);
  try {
    const response = await fetch(contactEndpoint, {
      method: 'POST',
      body: JSON.stringify(Object.fromEntries(data)),
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      redirect: 'error',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (response.status === 429) return 'rate-limited';
    if (response.status === 413) return 'invalid';
    const result = await response.json();
    if (response.status === 200 && result?.state === 'sent') return 'sent';
    if (response.status === 503 && result?.state === 'unavailable') return 'unavailable';
    if ([400, 415, 422].includes(response.status) && result?.state === 'invalid') return 'invalid';
    if ([403, 405, 408, 422].includes(response.status) && result?.state === 'rejected') return 'rejected';
    return 'unconfirmed';
  } finally {
    clearTimeout(timeout);
  }
}
