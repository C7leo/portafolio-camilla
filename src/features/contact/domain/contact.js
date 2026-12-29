export const contactFields = { name: 120, email: 254, message: 3000 };

const emailAddress = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const unsafeControl = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

export function validateContact(data) {
  const values = {};
  for (const [field, maxLength] of Object.entries(contactFields)) {
    const input = data?.[field];
    if (typeof input !== 'string' || !input.trim()) return { field, reason: 'required' };
    const value = input.trim();
    if (input.length > maxLength) return { field, reason: 'too-long' };
    if (unsafeControl.test(value) || (field !== 'message' && /[\r\n\t]/.test(value))) {
      return { field, reason: 'invalid' };
    }
    if (field === 'email' && !emailAddress.test(value)) return { field, reason: 'email' };
    values[field] = value;
  }
  return { values };
}
