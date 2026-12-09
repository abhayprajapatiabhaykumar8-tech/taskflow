(async function () {
  const user = await initShell('tasks');
  if (!user) return;

  let projects = [];
  let tasks = [];
  let editingId = null;

  const area = $('#taskArea');
  const filters = {
    search: $('#search'),
    project: $('#projectFilter'),
    status: $('#statusFilter'),
    priority: $('#priorityFilter'),
    assignee: $('#assigneeFilter'),
    overdue: $('#overdueFilter'),
  };

  const options = (labels, selected) =>
    Object.entries(labels)
      .map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`)
      .join('');

  // Who may change what (the server checks this too)
  const canEditAll = (t) =>
    user.role === 'admin' || t.project.owner === user._id || t.createdBy._id === user._id;
  const canChangeStatus = (t) =>
    canEditAll(t) || (t.assignee && t.assignee._id === user._id);

  // ---------- Load ----------
  async function loadTasks() {
    area.innerHTML = '<div class="skeleton"></div>';
    const params = new URLSearchParams();
    if (filters.search.value.trim()) params.set('search', filters.search.value.trim());
    if (filters.project.value) params.set('project', filters.project.value);
    if (filters.status.value) params.set('status', filters.status.value);
    if (filters.priority.value) params.set('priority', filters.priority.value);
    if (filters.assignee.value) params.set('assignee', filters.assignee.value);
    if (filters.overdue.checked) params.set('overdue', 'true');

    try {
      const data = await API.get('/tasks?' + params.toString());
      tasks = data.tasks;
      render();
    } catch (err) {
      area.innerHTML = `<div class="empty"><h3>Could not load tasks</h3>${escapeHtml(err.message)}</div>`;
    }
  }

  function render() {
    if (!tasks.length) {
      const filtered = Object.values(filters).some((f) => (f.type === 'checkbox' ? f.checked : f.value));
      area.innerHTML = `<div class="empty">
        <h3>${filtered ? 'No tasks match your filters' : 'No tasks yet'}</h3>
        ${filtered ? 'Try different filters.' : 'Click "New task" to add the first one.'}
      </div>`;
      return;
    }

    area.innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr>
        <th>Task</th><th>Priority</th><th>Status</th><th>Assignee</th><th>Due</th><th></th>
      </tr></thead>
      <tbody>${tasks.map(rowHtml).join('')}</tbody>
    </table></div>`;
  }

  function rowHtml(t) {
    const overdue = isOverdue(t.dueDate, t.status);
    const all = canEditAll(t);
    return `<tr>
      <td>
        <strong>${escapeHtml(t.title)}</strong>
        <div class="muted small">${escapeHtml(t.project.name)}</div>
      </td>
      <td><span class="badge ${t.priority}">${PRIORITY_LABELS[t.priority]}</span></td>
      <td>
        <select class="input status-select" data-status="${t._id}" ${canChangeStatus(t) ? '' : 'disabled'}>
          ${options(TASK_STATUS_LABELS, t.status)}
        </select>
      </td>
      <td>${t.assignee
        ? `<span class="cell-user">${avatarHtml(t.assignee)}${escapeHtml(t.assignee.name)}</span>`
        : '<span class="muted">Unassigned</span>'}</td>
      <td class="${overdue ? 'overdue' : ''}">${t.dueDate ? escapeHtml(formatDate(t.dueDate)) : '—'}</td>
      <td>${all ? `<div class="cell-actions">
        <button class="btn btn-ghost btn-sm" data-edit="${t._id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-delete="${t._id}">Delete</button>
      </div>` : ''}</td>
    </tr>`;
  }

  // ---------- Filters ----------
  let timer;
  filters.search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(loadTasks, 300);
  });
  ['project', 'status', 'priority', 'assignee', 'overdue'].forEach((k) =>
    filters[k].addEventListener('change', loadTasks)
  );

  // ---------- Inline status change + edit/delete buttons ----------
  area.addEventListener('change', async (e) => {
    const id = e.target.dataset.status;
    if (!id) return;
    try {
      await API.put(`/tasks/${id}`, { status: e.target.value });
      toast('Status updated');
      loadTasks();
    } catch (err) {
      toast(err.message, 'error');
      loadTasks();
    }
  });

  area.addEventListener('click', async (e) => {
    const editId = e.target.dataset.edit;
    const deleteId = e.target.dataset.delete;

    if (editId) openForm(tasks.find((t) => t._id === editId));

    if (deleteId) {
      const task = tasks.find((t) => t._id === deleteId);
      if (!confirm(`Delete task "${task.title}"?`)) return;
      try {
        await API.del(`/tasks/${deleteId}`);
        toast('Task deleted');
        loadTasks();
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });

  // ---------- Create / edit modal ----------
  function fillAssignees(projectId, selectedId) {
    const project = projects.find((p) => p._id === projectId);
    const members = project ? project.members : [];
    $('#assignee').innerHTML =
      '<option value="">Unassigned</option>' +
      members
        .map((m) => `<option value="${m._id}" ${m._id === selectedId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`)
        .join('');
  }

  function openForm(task) {
    if (!task && !projects.length) {
      toast('Create or join a project first', 'error');
      return;
    }
    editingId = task ? task._id : null;
    $('#modalTitle').textContent = task ? 'Edit task' : 'New task';
    $('#formError').classList.add('hidden');

    $('#title').value = task ? task.title : '';
    $('#description').value = task ? task.description : '';
    $('#priority').value = task ? task.priority : 'medium';
    $('#status').value = task ? task.status : 'todo';
    $('#dueDate').value = task && task.dueDate ? task.dueDate.slice(0, 10) : '';

    const projectSelect = $('#project');
    projectSelect.innerHTML = projects
      .map((p) => `<option value="${p._id}">${escapeHtml(p.name)}</option>`)
      .join('');
    // A task cannot move to another project, so lock the field when editing
    projectSelect.value = task ? task.project._id : filters.project.value || projects[0]._id;
    projectSelect.disabled = !!task;

    fillAssignees(projectSelect.value, task && task.assignee ? task.assignee._id : '');
    openModal('taskModal');
  }

  $('#project').addEventListener('change', (e) => fillAssignees(e.target.value, ''));
  $('#newBtn').addEventListener('click', () => openForm(null));
  $('#cancelBtn').addEventListener('click', () => closeModal('taskModal'));
  $('#closeX').addEventListener('click', () => closeModal('taskModal'));

  $('#taskForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = $('#formError');
    const button = $('#saveBtn');
    errorBox.classList.add('hidden');

    const payload = {
      title: $('#title').value.trim(),
      description: $('#description').value.trim(),
      assignee: $('#assignee').value || null,
      priority: $('#priority').value,
      status: $('#status').value,
      dueDate: $('#dueDate').value || null,
    };
    if (!editingId) payload.project = $('#project').value;

    button.disabled = true;
    try {
      if (editingId) await API.put(`/tasks/${editingId}`, payload);
      else await API.post('/tasks', payload);
      closeModal('taskModal');
      toast(editingId ? 'Task updated' : 'Task created');
      loadTasks();
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove('hidden');
    } finally {
      button.disabled = false;
    }
  });

  // ---------- Start ----------
  try {
    projects = (await API.get('/projects')).projects;
  } catch (err) {
    toast(err.message, 'error');
  }
  filters.project.innerHTML =
    '<option value="">All projects</option>' +
    projects.map((p) => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('');

  // /pages/tasks.html?project=ID opens with that project selected
  const wanted = new URLSearchParams(window.location.search).get('project');
  if (wanted && projects.some((p) => p._id === wanted)) filters.project.value = wanted;

  loadTasks();
})();
