import { apiUrl, apiHeaders } from '../../app/services/apiClient.js';

async function request(path, options = {}) {
  const res = await fetch(apiUrl(`/api/auth${path}`), { ...options, credentials: 'include', headers: apiHeaders({ 'Content-Type': 'application/json', ...(options.headers || {}) }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Something went wrong.');
  return data;
}
export const authApi = {
  me: () => request('/me'),
  login: (email, password) => request('/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  firebaseLogin: idToken => request('/firebase', { method: 'POST', body: JSON.stringify({ idToken }) }),
  logout: () => request('/logout', { method: 'POST' }),
  forgotPassword: email => request('/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token, password) => request('/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }),
  changePassword: (currentPassword, newPassword) => request('/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
  sessions: () => request('/sessions'),
  revokeSession: id => request(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
};
