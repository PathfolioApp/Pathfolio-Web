const endpoints = [
  {
    method: 'GET', path: '/api/announcements', scope: 'announcement.view', title: 'List campus announcements and news', parameters: [],
    sample: { success: true, items: [], unreadCount: 0 }
  },
  {
    method: 'GET', path: '/api/profile', scope: 'profile.view', title: 'Get your profile', parameters: [],
    sample: { success: true, student: { id: 'student-id', personal: { fullName: 'Alex Student' }, academic: {} } }
  },
  {
    method: 'GET', path: '/api/resumes', scope: 'resume.view', title: 'List your resumes', parameters: [],
    sample: []
  },
  {
    method: 'GET', path: '/api/resumes/categories', scope: 'resume.view', title: 'List resume categories', parameters: [],
    sample: ['General']
  },
  {
    method: 'GET', path: '/api/opportunities', scope: 'opportunity.view', title: 'List published opportunities', parameters: [],
    sample: { success: true, jobPosts: [] }
  },
  {
    method: 'GET', path: '/api/opportunities/mine', scope: 'application.view', title: 'List your applications', parameters: [],
    sample: { success: true, applications: [] }
  }
];

const scopeIds = [...new Set(endpoints.map(endpoint => endpoint.scope))];
const find = (method, path) => endpoints.find(endpoint => endpoint.method === method && endpoint.path === path.replace(/\/$/, ''));
const limit = { requests: 120, windowSeconds: 60 };

module.exports = { endpoints, scopeIds, find, limit };
