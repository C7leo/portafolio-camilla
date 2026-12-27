export async function submitMessage(data, deliver) {
  try {
    const { confirmed, status } = await deliver(data);
    if (confirmed) return 'sent';
    return status === 429 ? 'rate-limited' : 'unconfirmed';
  } catch {
    return 'connection-error';
  }
}
