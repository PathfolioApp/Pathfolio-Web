/**
 * Single API access point for the whole frontend.
 *
 * - VITE_API_BASE_URL lets the app be hosted separately from the API
 *   (empty = same origin, requests stay relative like `/api/...`).
 * Requests authenticate as the individual user through the pf_session cookie.
 * Personal API keys use Authorization: Bearer and are separate from this client.
 */

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/i, '');
export const API_BASE = `${RAW_BASE}/api`;

/**
 * Resolve a path to an absolute API URL. Accepts both styles used across the
 * codebase: full paths starting with `/api/...` and endpoint-only paths like
 * `/login` or `/jobs` that callers prepend their module base to.
 */
export function apiUrl(path) {
  if (!path.startsWith('/api/')) return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
  return `${RAW_BASE}${path}`;
}

/** Headers every API request should carry (extra headers win on conflict). */
export function apiHeaders(extra = {}) {
  return { ...extra };
}
