/** A new post that was never saved is kept on this device for a day, per client. */
const KEEP_MS = 24 * 60 * 60 * 1000;
const keyFor = (clientId) => `socialhyve_unsaved_post_${clientId}`;

export function readLocalDraft(clientId, now = Date.now()) {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(clientId)) || 'null');
    if (saved?.form && now - saved.at < KEEP_MS) return saved;
    localStorage.removeItem(keyFor(clientId));
  } catch { /* unreadable: treat as none */ }
  return null;
}

export function writeLocalDraft(clientId, form, media) {
  try {
    localStorage.setItem(keyFor(clientId), JSON.stringify({ at: Date.now(), form, media }));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalDraft(clientId) {
  localStorage.removeItem(keyFor(clientId));
}
