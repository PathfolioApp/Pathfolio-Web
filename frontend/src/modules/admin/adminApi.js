import { apiUrl, apiHeaders } from '../../app/services/apiClient.js';

async function request(path, options = {}) {
  const response = await fetch(apiUrl(`/api/admin${path}`), { ...options, credentials: 'include', headers: apiHeaders({ 'Content-Type': 'application/json', ...(options.headers || {}) }) });
  const data = await response.json().catch(error => { if (error.name === 'AbortError') throw error; throw new Error('The server returned an invalid response. Please retry shortly.'); });
  if (!response.ok) throw new Error(data.message || 'Unable to complete this admin action.');
  return data;
}

export const adminApi = {
  profileRules: () => request('/profile-edit/rules'),
  saveProfileRule: data => request('/profile-edit/rules', { method: 'PUT', body: JSON.stringify(data) }),
  profileRequests: status => request(`/profile-edit/requests?status=${encodeURIComponent(status)}`),
  reviewProfileRequests: data => request('/profile-edit/requests/review', { method: 'POST', body: JSON.stringify(data) }),
  personalKeys: search => request(`/api-keys?search=${encodeURIComponent(search)}`),
  apiKeyDocs: () => request('/api-keys/documentation'),
  createPersonalKey: data => request('/api-keys', { method: 'POST', body: JSON.stringify(data) }),
  revokePersonalKey: id => request(`/api-keys/${id}`, { method: 'DELETE' }),
  announcements: () => request('/announcements'),
  saveAnnouncement: (id, data) => request(id ? `/announcements/${id}` : '/announcements', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(data) }),
  usersPage: filters => request(`/users/page?${new URLSearchParams(filters)}`),
  usersOverview: () => request('/users/overview'),
  async exportUsers(filters) {
    const response = await fetch(apiUrl(`/api/admin/users/export?${new URLSearchParams(filters)}`), { credentials: 'include', headers: apiHeaders() });
    if (!response.ok) throw new Error('Unable to export users.');
    return response.text();
  },
  assignableRoles: () => request('/users/assignable-roles'),
  bulkUsers: data => request('/users/bulk', { method: 'PATCH', body: JSON.stringify(data) }),
  roles: () => request('/roles'),
  saveRole: (id, data) => request(id ? `/roles/${id}` : '/roles', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(data) }),
  deleteRole: id => request(`/roles/${id}`, { method: 'DELETE' }),
  overrides: id => request(`/users/${id}/permissions`),
  saveOverrides: (id, data) => request(`/users/${id}/permissions`, { method: 'PATCH', body: JSON.stringify(data) }),
  users: () => request('/users'),
  userDetail: id => request(`/users/${id}`),
  overview: () => request('/overview'),
  setUserBlocked: (id, blocked) => request(`/users/${id}/block`, { method: 'PATCH', body: JSON.stringify({ blocked }) }),
  deleteUser: id => request(`/users/${id}`, { method: 'DELETE' }),
  createUser: data => request('/users', { method: 'POST', body: JSON.stringify(data) }),
  importUsers: rows => request('/users/import', { method: 'POST', body: JSON.stringify({ rows }) }),
  setUserRole: (id, role) => request(`/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  companies: () => request('/companies'),
  importCompanies: rows => request('/companies/import', { method: 'POST', body: JSON.stringify({ rows }) }),
  createCompany: data => request('/companies', { method: 'POST', body: JSON.stringify(data) }),
  updateCompany: (id, data) => request(`/companies/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  archiveCompany: id => request(`/companies/${id}`, { method: 'DELETE' }),
  jobPosts: status => request(`/job-posts${status ? `?status=${status}` : ''}`),
  jobPost: id => request(`/job-posts/${id}`),
  createJobPost: data => request('/job-posts', { method: 'POST', body: JSON.stringify(data) }),
  updateJobPost: (id, data) => request(`/job-posts/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  // Approval workflow: admin reviews pending jobs, then publishes them.
  reviewJobPost: (id, decision, note) => request(`/job-posts/${id}/review`, { method: 'POST', body: JSON.stringify({ decision, note }) }),
  publishJobPost: id => request(`/job-posts/${id}/publish`, { method: 'POST' }),
  unpublishJobPost: id => request(`/job-posts/${id}/unpublish`, { method: 'POST' }),
  reopenJobPost: id => request(`/job-posts/${id}/reopen`, { method: 'POST' }),
  // Admin-only student discovery & recruiter sharing.
  searchStudents: params => request(`/students?${new URLSearchParams(params).toString()}`),
  studentRecord: (id, signal) => request(`/students/${encodeURIComponent(id)}/record`, { signal }),
  studentDetail: id => request(`/students/${id}`),
  recruiters: () => request('/recruiters'),
  shares: () => request('/shares'),
  createShare: data => request('/shares', { method: 'POST', body: JSON.stringify(data) }),
  logs: params => request(`/logs?${new URLSearchParams(Object.entries(params).filter(([, value]) => String(value).trim() !== '')).toString()}`),
  uploadSignature: () => request('/uploads/signature', { method: 'POST' }),
  analyzeJobDescription: async data => {
    const controller = new window.AbortController();
    const timeout = setTimeout(() => controller.abort(),30000);
    try { return await request('/jd/analyze', { method: 'POST', body: JSON.stringify(data), signal:controller.signal }); }
    catch (error) { if (error.name === 'AbortError') throw new Error('JD analysis timed out. Please try again.', { cause: error }); throw error; }
    finally { clearTimeout(timeout); }
  },
  applications: jobPostId => request(`/applications${jobPostId ? `?jobPostId=${jobPostId}` : ''}`),
  updateApplication: (id, data) => request(`/applications/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  updateApplicationsBulk: (ids, data) => request('/applications/bulk', { method: 'PATCH', body: JSON.stringify({ ids, ...data }) }),
  getPlacementPolicy: () => request('/placement-policy'),
  updatePlacementPolicy: data => request('/placement-policy', { method: 'PUT', body: JSON.stringify(data) })
};
