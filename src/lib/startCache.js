const PREFIX = 'socialhyve_start_';

/**
 * What the app needs before it can draw anything (workspace, clients, role), kept from
 * the last visit so it opens at once. A fresh copy always follows, and access is decided
 * by the database, never by this copy.
 */
export function readStart(name, userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + name));
    return userId && saved?.userId === userId ? saved.value : null;
  } catch {
    return null;
  }
}

export function writeStart(name, userId, value) {
  if (!userId) return;
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify({ userId, value }));
  } catch {
    // Private windows and full storage just start the slower way.
  }
}

export function clearStart() {
  try {
    Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => localStorage.removeItem(key));
  } catch {
    // Nothing was kept.
  }
}
