export const contactEndpoint = import.meta.env.VITE_FORMSPREE_URL?.trim();

export async function sendContactMessage(data) {
  const response = await fetch(contactEndpoint, {
    method: 'POST',
    body: data,
    headers: { Accept: 'application/json' },
  });
  const result = await response.json().catch(() => null);
  return {
    confirmed: response.ok && result?.ok === true,
    status: response.status,
  };
}
