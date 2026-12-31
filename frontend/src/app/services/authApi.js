import { apiUrl, apiHeaders } from '../../app/services/apiClient.js';
import { webLog } from './logger.js';

async function request(path, options = {}) {
  const method = options.method || 'GET';
  const res = await fetch(apiUrl(`/api/auth${path}`), { ...options, credentials: 'include', headers: apiHeaders({ 'Content-Type': 'application/json', ...(options.headers || {}) }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    webLog.api.warn(`${method} /api/auth${path} -> ${res.status}: ${data.message || 'error'}`);
    throw new Error(data.message || 'Something went wrong.');
  }
  webLog.api.info(`${method} /api/auth${path} -> ${res.status}`);
  return data;
}
export const authApi = {
  me: () => request('/me'),
  login: (email, password) => request('/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  firebaseLogin: idToken => request('/firebase', { method: 'POST', body: JSON.stringify({ idToken }) }),
  requestEmailLink: email => request('/email-link', { method: 'POST', body: JSON.stringify({ email }) }),
  verifyEmailLink: token => request('/email-link/verify', { method: 'POST', body: JSON.stringify({ token }) }),
  logout: () => request('/logout', { method: 'POST' }),
  forgotPassword: email => request('/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token, password) => request('/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }),
  changePassword: (currentPassword, newPassword) => request('/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
  sessions: () => request('/sessions'),
  revokeSession: id => request(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
};
