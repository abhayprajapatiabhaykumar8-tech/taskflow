// One place for every request to the backend.
// It adds the JWT token automatically and turns errors into readable messages.
const API = {
  async request(path, { method = 'GET', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('token');
    if (token) headers.Authorization = `Bearer ${token}`;

    let res;
    try {
      res = await fetch('/api' + path, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      throw new Error('Cannot reach the server. Is it running?');
    }

    let data = {};
    try { data = await res.json(); } catch (e) { /* empty body */ }

    // Expired/invalid token on a normal page: send the user to login
    const isAuthForm = path === '/auth/login' || path === '/auth/register';
    if (res.status === 401 && !isAuthForm) {
      Auth.clear();
      window.location.href = '/pages/login.html';
      throw new Error(data.message || 'Session expired');
    }

    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
  },
  get: (path) => API.request(path),
  post: (path, body) => API.request(path, { method: 'POST', body }),
  put: (path, body) => API.request(path, { method: 'PUT', body }),
  del: (path) => API.request(path, { method: 'DELETE' }),
};
