/* global TextEncoder, crypto */
const enc = new TextEncoder();
/** True when HyveHQ signed this exact text within the last 5 minutes. */
export async function signedByHyveHQ({ secret, time, sign, text, now = Date.now() }) {
  if (!secret || secret.length < 32 || !/^\d{13}$/.test(time || '') || !/^[0-9a-f]{64}$/.test(sign || '')) return false;
  if (Math.abs(now - Number(time)) > 300000) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const bytes = Uint8Array.from(sign.match(/../g), (h) => parseInt(h, 16));
  return crypto.subtle.verify('HMAC', key, bytes, enc.encode(`${time}.${text}`));
}
