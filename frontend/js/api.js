const API = {
  base: '/api',

  getToken() { return localStorage.getItem('fiq_token'); },
  setToken(t) { localStorage.setItem('fiq_token', t); },
  clearToken() { localStorage.removeItem('fiq_token'); localStorage.removeItem('fiq_user'); },
  getUser() { try { return JSON.parse(localStorage.getItem('fiq_user')); } catch { return null; } },
  setUser(u) { localStorage.setItem('fiq_user', JSON.stringify(u)); },

  async req(method, path, body = null) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' }
    };
    const token = this.getToken();
    if (token) opts.headers['Authorization'] = 'Bearer ' + token;
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(this.base + path, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  },

  get(path)         { return this.req('GET',    path); },
  post(path, body)  { return this.req('POST',   path, body); },
  put(path, body)   { return this.req('PUT',    path, body); },
  delete(path)      { return this.req('DELETE', path); },
};
