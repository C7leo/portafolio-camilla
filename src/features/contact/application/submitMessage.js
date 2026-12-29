export async function submitMessage(data, deliver) {
  try {
    return await deliver(data);
  } catch {
    return 'unconfirmed';
  }
}
