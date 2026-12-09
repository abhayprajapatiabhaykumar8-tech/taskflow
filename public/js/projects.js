(async function () {
  const user = await initShell('projects');
  if (!user) return;

  const canCreate = ['admin', 'manager'].includes(user.role);
  let projects = [];
  let allUsers = [];
  let editingId = null;

  const grid = $('#grid');
  const searchInput = $('#search');
  const statusFilter = $('#statusFilter');

  if (canCreate) $('#newBtn').classList.remove('hidden');

  const canManage = (p) => user.role === 'admin' || p.owner._id === user._id;

  // ---------- Load + render ----------
  async function loadProjects() {
    grid.innerHTML = '<div class="skeleton"></div>'.repeat(3);
    const params = new URLSearchParams();
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (statusFilter.value) params.set('status', statusFilter.value);

    try {
      const data = await API.get('/projects?' + params.toString());
      projects = data.projects;
      render();
    } catch (err) {
      grid.innerHTML = `<div class="empty"><h3>Could not load projects</h3>${escapeHtml(err.message)}</div>`;
    }
  }

  function render() {
    if (!projects.length) {
      const filtered = searchInput.value || statusFilter.value;
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1">
        <h3>${filtered ? 'No projects match your filters' : 'No projects yet'}</h3>
        ${!filtered && canCreate ? 'Click "New project" to create your first one.' :
          !filtered ? 'You will see projects here once you are added to one.' : 'Try a different search.'}
      </div>`;
      return;
    }

    grid.innerHTML = projects.map((p) => {
      const overdue = isOverdue(p.deadline, p.status);
      const shown = p.members.slice(0, 4).map(avatarHtml).join('');
      const extra = p.members.length > 4 ? `<span class="avatar">+${p.members.length - 4}</span>` : '';
      return `
        <article class="card project-card">
          <div class="card-top">
            <span class="badge ${p.status}">${STATUS_LABELS[p.status]}</span>
            ${canManage(p) ? `<div class="card-actions">
              <button class="btn btn-ghost btn-sm" data-edit="${p._id}">Edit</button>
              <button class="btn btn-ghost btn-sm" data-delete="${p._id}">Delete</button>
            </div>` : ''}
          </div>
          <h3><a href="/pages/project-details.html?id=${p._id}">${escapeHtml(p.name)}</a></h3>
          <p class="clamp">${escapeHtml(p.description) || 'No description'}</p>
          <div class="meta">
            <span class="${overdue ? 'overdue' : ''}">${overdue ? 'Overdue · ' : 'Due '}${escapeHtml(formatDate(p.deadline))}</span>
            <span class="avatars">${shown}${extra}</span>
          </div>
        </article>`;
    }).join('');
  }

  // ---------- Search & filter ----------
  let timer;
  searchInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(loadProjects, 300); // wait until the user stops typing
  });
  statusFilter.addEventListener('change', loadProjects);

  // ---------- Create / edit modal ----------
  async function loadUsers() {
    if (allUsers.length) return;
    const data = await API.get('/users');
    allUsers = data.users;
  }

  function renderMemberList(selectedIds, ownerId) {
    $('#memberList').innerHTML = allUsers
      .filter((u) => u._id !== ownerId)
      .map((u) => `
        <label>
          <input type="checkbox" value="${u._id}" ${selectedIds.includes(u._id) ? 'checked' : ''} />
          ${escapeHtml(u.name)} <small>${escapeHtml(u.role)}</small>
        </label>`)
      .join('') || '<label class="muted">No other users yet</label>';
  }

  async function openForm(project) {
    editingId = project ? project._id : null;
    $('#modalTitle').textContent = project ? 'Edit project' : 'New project';
    $('#formError').classList.add('hidden');
    $('#name').value = project ? project.name : '';
    $('#description').value = project ? project.description : '';
    $('#deadline').value = project && project.deadline ? project.deadline.slice(0, 10) : '';
    $('#status').value = project ? project.status : 'active';

    try {
      await loadUsers();
    } catch (err) {
      toast(err.message, 'error');
      return;
    }
    const ownerId = project ? project.owner._id : user._id;
    const selected = project ? project.members.map((m) => m._id) : [];
    renderMemberList(selected, ownerId);
    openModal('projectModal');
  }

  $('#newBtn').addEventListener('click', () => openForm(null));
  $('#cancelBtn').addEventListener('click', () => closeModal('projectModal'));
  $('#closeX').addEventListener('click', () => closeModal('projectModal'));

  $('#projectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = $('#formError');
    const button = $('#saveBtn');
    errorBox.classList.add('hidden');

    const payload = {
      name: $('#name').value.trim(),
      description: $('#description').value.trim(),
      deadline: $('#deadline').value || null,
      status: $('#status').value,
      members: $$('#memberList input:checked').map((c) => c.value),
    };

    button.disabled = true;
    try {
      if (editingId) await API.put(`/projects/${editingId}`, payload);
      else await API.post('/projects', payload);
      closeModal('projectModal');
      toast(editingId ? 'Project updated' : 'Project created');
      loadProjects();
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove('hidden');
    } finally {
      button.disabled = false;
    }
  });

  // ---------- Edit / delete buttons on cards ----------
  grid.addEventListener('click', async (e) => {
    const editId = e.target.dataset.edit;
    const deleteId = e.target.dataset.delete;

    if (editId) openForm(projects.find((p) => p._id === editId));

    if (deleteId) {
      const project = projects.find((p) => p._id === deleteId);
      if (!confirm(`Delete "${project.name}"? This cannot be undone.`)) return;
      try {
        await API.del(`/projects/${deleteId}`);
        toast('Project deleted');
        loadProjects();
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });

  loadProjects();
})();
