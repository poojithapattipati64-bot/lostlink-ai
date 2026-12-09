// Thin API client. Auth token provider is injected by the auth context.
let tokenProvider = async () => null;
export const setTokenProvider = (fn) => { tokenProvider = fn; };

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

async function request(method, url, { body, form } = {}) {
  const headers = {};
  const token = await tokenProvider();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch(url, { method, headers, body: payload }); }
  catch { throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.details);
  return data;
}

export const api = {
  config: () => request('GET', '/api/config'),
  register: (b) => request('POST', '/api/auth/register', { body: b }),
  login: (b) => request('POST', '/api/auth/login', { body: b }),
  me: () => request('GET', '/api/me'),
  updateMe: (b) => request('PUT', '/api/me', { body: b }),
  items: (mine) => request('GET', `/api/items${mine ? '?mine=1' : ''}`),
  createItem: (form) => request('POST', '/api/items', { form }),
  matches: (mine) => request('GET', `/api/matches${mine ? '?mine=1' : ''}`),
  match: (id) => request('GET', `/api/matches/${id}`),
  startVerification: (id) => request('POST', `/api/matches/${id}/verification`),
  submitAnswers: (id, answers) => request('POST', `/api/verifications/${id}/answers`, { body: { answers } }),
  notifications: () => request('GET', '/api/notifications'),
  markRead: (id) => request('POST', `/api/notifications/${id}/read`),
  recovery: () => request('GET', '/api/recovery'),
  recoveryOne: (id) => request('GET', `/api/recovery/${id}`),
  advance: (id) => request('POST', `/api/recovery/${id}/advance`),
  adminStats: () => request('GET', '/api/admin/stats'),
  adminPending: () => request('GET', '/api/admin/pending'),
  adminApprove: (id) => request('POST', `/api/admin/matches/${id}/approve`),
  adminReject: (id) => request('POST', `/api/admin/matches/${id}/reject`),
  adminFlag: (type, id, reason) => request('POST', `/api/admin/items/${type}/${id}/flag`, { body: { reason } }),
  // images need the bearer token, so fetch them as blobs
  async imageBlobUrl(path) {
    const token = await tokenProvider();
    const res = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new ApiError(res.status, 'Image unavailable');
    return URL.createObjectURL(await res.blob());
  },
};
