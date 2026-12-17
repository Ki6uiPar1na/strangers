const API_BASE = '/api';

function getSessionId() {
  return localStorage.getItem('anonchat_session_id');
}

function setSessionId(id) {
  localStorage.setItem('anonchat_session_id', id);
}

function getDeviceId() {
  let id = localStorage.getItem('anonchat_device_id');
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now() + Math.random().toString(36).slice(2);
    localStorage.setItem('anonchat_device_id', id);
  }
  return id;
}

// Chrome hides the phone model unless asked. Ask once (Android Chrome/Edge), remember it, and send it as a header.
const MODEL_KEY = 'anonchat_device_model';
export const deviceHintsReady = (async () => {
  try {
    if (!localStorage.getItem(MODEL_KEY) && navigator.userAgentData?.getHighEntropyValues) {
      const h = await Promise.race([
        navigator.userAgentData.getHighEntropyValues(['model']),
        new Promise((r) => setTimeout(() => r({}), 800)),
      ]);
      if (h.model) localStorage.setItem(MODEL_KEY, h.model);
    }
  } catch { /* hints are optional */ }
})();

async function request(endpoint, options = {}) {
  const sessionId = getSessionId();
  const deviceId = getDeviceId();
  const headers = {
    'Content-Type': 'application/json',
    ...(sessionId ? { 'x-session-id': sessionId } : {}),
    'x-device-id': deviceId,
    ...(localStorage.getItem(MODEL_KEY) ? { 'x-device-model': localStorage.getItem(MODEL_KEY) } : {}),
    ...options.headers,
  };

  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const e = new Error(err.error || 'Request failed');
    e.status = res.status;
    throw e;
  }

  return res.json();
}

export const api = {
  createSession: async () => {
    const data = await request('/session', { method: 'POST' });
    setSessionId(data.sessionId);
    return data;
  },

  getSession: async () => {
    const data = await request('/session/me');
    // The server may swap an old guessable id for a random one: keep the new one.
    if (data?.sessionId && data.sessionId !== getSessionId()) setSessionId(data.sessionId);
    return data;
  },

  verifyStudent: (roll, reg) =>
    request('/verify/student', { method: 'POST', body: { roll, reg } }),

  verifyPhone: (phone) =>
    request('/verify/phone', { method: 'POST', body: { phone } }),

  updateMood: (mood) =>
    request('/session/mood', { method: 'PUT', body: { mood } }),

  updateGender: (gender, preferredGender) =>
    request('/session/gender', { method: 'PUT', body: { gender, preferredGender } }),

  findMatch: () => request('/match/find', { method: 'POST' }),

  matchActive: () => request('/match/active'),

  sendMessage: (roomCode, content) =>
    request('/chat/send', { method: 'POST', body: { roomCode, content } }),

  getMessages: (roomCode) => request(`/chat/messages/${roomCode}`),

  nextChat: () => request('/chat/next', { method: 'POST' }),

  reportUser: (reportedSessionId, reason, details, roomCode) =>
    request('/report', {
      method: 'POST',
      body: { reportedSessionId, reason, details, roomCode },
    }),

  admin: {
    login: (email, password) =>
      request('/admin/login', { method: 'POST', body: { email, password } }),

    getStats: (token) =>
      request('/admin/stats', { token }),

    getSessions: (token, page = 1) =>
      request(`/admin/sessions?page=${page}&limit=20`, { token }),

    getSessionMessages: (token, sessionId, page = 1) =>
      request(`/admin/sessions/${sessionId}/messages?page=${page}&limit=50`, { token }),

    getConversations: (token, page = 1) =>
      request(`/admin/conversations?page=${page}&limit=20`, { token }),

    getReports: (token, page = 1, status) =>
      request(`/admin/reports?page=${page}&limit=20${status ? `&status=${status}` : ''}`, { token }),

    resolveReport: (token, id) =>
      request(`/admin/reports/${id}/resolve`, { method: 'POST', token }),

    createBan: (token, data) =>
      request('/admin/bans', { method: 'POST', body: data, token }),

    unbanSession: (token, sessionId) =>
      request('/admin/unban', { method: 'POST', body: { sessionId }, token }),

    removeBan: (token, id) =>
      request(`/admin/bans/${id}`, { method: 'DELETE', token }),

    getAnalytics: (token, days = 7) =>
      request(`/admin/analytics?days=${days}`, { token }),

    getDevices: (token, page = 1) =>
      request(`/admin/devices?page=${page}&limit=20`, { token }),
  },
};

export { getSessionId, setSessionId, getDeviceId };
