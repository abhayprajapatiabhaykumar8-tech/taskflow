// Small helpers shared by all pages: DOM shortcuts, toasts, modals, app shell.
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// IMPORTANT: always escape user text before putting it into innerHTML (prevents XSS)
function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
}

function formatDate(value) {
  if (!value) return 'No deadline';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function isOverdue(deadline, status) {
  if (!deadline || status === 'completed') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(deadline) < today;
}

const STATUS_LABELS = { active: 'Active', on_hold: 'On hold', completed: 'Completed' };
const TASK_STATUS_LABELS = { todo: 'To Do', in_progress: 'In Progress', completed: 'Completed' };
const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
const ISSUE_STATUS_LABELS = { open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed' };
const ROLE_LABELS = { admin: 'Admin', manager: 'Manager', developer: 'Developer' };

// Reads a CSS variable such as --accent (used by the charts)
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// "5 minutes ago" style text
function timeAgo(value) {
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const units = [['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [name, size] of units) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      return `${n} ${name}${n > 1 ? 's' : ''} ago`;
    }
  }
  return 'just now';
}

function avatarHtml(user) {
  return `<span class="avatar" title="${escapeHtml(user.name)}">${escapeHtml(initials(user.name))}</span>`;
}

// ----- Toasts -----
function toast(message, type = 'success') {
  let box = $('.toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ----- Modals -----
function openModal(id) { $('#' + id).classList.add('open'); }
function closeModal(id) { $('#' + id).classList.remove('open'); }

document.addEventListener('click', (e) => {
  // click on the dark backdrop closes the modal
  if (e.target.classList.contains('modal-backdrop')) e.target.classList.remove('open');
});

// ----- Icons (inline SVG) -----
const ICONS = {
  logo: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/></svg>',
  columns: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/></svg>',
  bug: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="8" y="8" width="8" height="11" rx="4"/><path d="M12 8V5M4 13h4M16 13h4M5 7l3 2M19 7l-3 2M5 19l3-2M19 19l-3-2"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18 14a6.5 6.5 0 013.5 6"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>',
};

// ----- App shell: sidebar + top bar -----
// Call at the top of every protected page. Returns the logged-in user (or null).
async function initShell(activePage) {
  if (!Auth.requireAuth()) return null;

  // Ask the server who we are, so role changes are picked up
  try {
    const { user } = await API.get('/auth/me');
    Auth.save(localStorage.getItem('token'), user);
  } catch (err) {
    return null; // a 401 already redirected to login
  }
  const user = Auth.getUser();

  const link = (key, href, icon, label) =>
    `<a class="nav-item ${activePage === key ? 'active' : ''}" href="${href}">${icon}${label}</a>`;
  const soon = (icon, label) =>
    `<span class="nav-item disabled" title="Coming in a later phase">${icon}${label}<span class="soon">Soon</span></span>`;

  $('#sidebar').innerHTML = `
    <div class="brand"><span class="brand-logo">${ICONS.logo}</span>TaskFlow</div>
    <div class="nav-label">Workspace</div>
    ${link('dashboard', '/pages/dashboard.html', ICONS.grid, 'Dashboard')}
    ${link('projects', '/pages/projects.html', ICONS.folder, 'Projects')}
    ${link('tasks', '/pages/tasks.html', ICONS.check, 'Tasks')}
    ${link('kanban', '/pages/kanban.html', ICONS.columns, 'Kanban')}
    ${link('issues', '/pages/issues.html', ICONS.bug, 'Issues')}
    <div class="nav-label">Manage</div>
    ${link('team', '/pages/team.html', ICONS.users, 'Team')}
    ${link('reports', '/pages/reports.html', ICONS.chart, 'Reports')}
  `;

  $('#topbar').innerHTML = `
    <button class="icon-btn menu-btn" id="menuBtn" aria-label="Menu">${ICONS.menu}</button>
    <div class="spacer"></div>
    <button class="icon-btn" id="themeBtn" aria-label="Toggle theme" title="Toggle dark/light">${ICONS.moon}</button>
    <div class="user-chip">
      <div class="who"><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(user.role)}</span></div>
      ${avatarHtml(user)}
    </div>
    <button class="btn btn-ghost btn-sm" id="logoutBtn">Logout</button>
  `;

  $('#themeBtn').addEventListener('click', toggleTheme);
  $('#logoutBtn').addEventListener('click', () => Auth.logout());
  $('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  return user;
}
