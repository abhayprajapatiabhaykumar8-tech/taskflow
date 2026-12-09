// Login state lives in localStorage: the JWT token and the user object.
const Auth = {
  save(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  getUser() {
    try { return JSON.parse(localStorage.getItem('user')); } catch (e) { return null; }
  },
  isLoggedIn() {
    return !!localStorage.getItem('token');
  },
  clear() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
  // Call at the top of every protected page
  requireAuth() {
    if (!this.isLoggedIn()) {
      window.location.href = '/pages/login.html';
      return false;
    }
    return true;
  },
  // Call on login/register pages
  redirectIfLoggedIn() {
    if (this.isLoggedIn()) window.location.href = '/pages/dashboard.html';
  },
  hasRole(...roles) {
    const user = this.getUser();
    return !!user && roles.includes(user.role);
  },
  async logout() {
    try { await API.post('/auth/logout'); } catch (e) { /* ignore */ }
    this.clear();
    window.location.href = '/pages/login.html';
  },
};
