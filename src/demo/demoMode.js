import { DEMO_USERS } from './demoUsers';

const FLAG = 'socialhyve_demo';
const ROLE = 'socialhyve_demo_role';
export const DEMO_DB_KEY = 'socialhyve_demo_db_v2';
export const DEMO_AUTH_KEY = 'socialhyve-demo-auth';
export const DEMO_URL = 'https://demo.socialhyve.invalid';

/** Demo mode never runs on the live site, only on previews and local builds. */
export function demoAllowed() {
  if (typeof window === 'undefined') return false;
  return !/(^|\.)socialhyve\.app$/i.test(window.location.hostname);
}

export function isDemoMode() {
  try {
    return demoAllowed() && window.localStorage.getItem(FLAG) === '1';
  } catch {
    return false;
  }
}

export function demoRole() {
  try {
    return window.localStorage.getItem(ROLE) || 'owner';
  } catch {
    return 'owner';
  }
}

export function demoUser() {
  return DEMO_USERS[demoRole()] || DEMO_USERS.owner;
}

function base64Url(value) {
  return btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export function demoSession(roleKey = demoRole()) {
  const person = DEMO_USERS[roleKey] || DEMO_USERS.owner;
  const lifetime = 30 * 24 * 3600;
  const exp = Math.floor(Date.now() / 1000) + lifetime;
  const user = {
    id: person.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: person.email,
    email_confirmed_at: '2026-01-01T00:00:00Z',
    user_metadata: { full_name: person.name },
    app_metadata: { provider: 'email' },
    created_at: '2026-01-01T00:00:00Z',
  };
  const claims = { sub: person.id, email: person.email, role: 'authenticated', aud: 'authenticated', exp };
  return {
    access_token: `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(claims)}.demo`,
    token_type: 'bearer',
    expires_in: lifetime,
    expires_at: exp,
    refresh_token: 'demo-refresh',
    user,
  };
}

/** Start demo mode as a person, or switch to another one. Reloads into their home page. */
export function enterDemo(roleKey = 'owner', path = '/app') {
  window.localStorage.setItem(FLAG, '1');
  window.localStorage.setItem(ROLE, roleKey);
  window.localStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(demoSession(roleKey)));
  window.localStorage.removeItem('socialhyve_active_client');
  window.location.href = path;
}

export function exitDemo() {
  [FLAG, ROLE, DEMO_AUTH_KEY, DEMO_DB_KEY, 'socialhyve_active_client'].forEach((key) => window.localStorage.removeItem(key));
  window.location.href = '/app/login';
}

export function resetDemoData() {
  window.localStorage.removeItem(DEMO_DB_KEY);
  window.location.href = '/app';
}
