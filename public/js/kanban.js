(async function () {
  const user = await initShell('kanban');
  if (!user) return;

  const COLUMNS = ['todo', 'in_progress', 'completed'];
  let projects = [];
  let tasks = [];
  let projectId = '';
  let newStatus = 'todo'; // column the "add task" modal will create in
  let draggingEl = null;
  let dropped = false; // was the card released on a column?

  const area = $('#boardArea');
  const projectSelect = $('#projectSelect');

  // Who may move a card (the server checks this too)
  const canMove = (t) =>
    user.role === 'admin' ||
    t.project.owner === user._id ||
    t.createdBy._id === user._id ||
    (t.assignee && t.assignee._id === user._id);

  // ---------- Load + render ----------
  async function loadBoard() {
    if (!projectId) {
      area.innerHTML = `<div class="empty"><h3>No projects yet</h3>Create or join a project to use the board.</div>`;
      return;
    }
    try {
      const data = await API.get(`/tasks?project=${projectId}&sort=order`);
      tasks = data.tasks;
      renderBoard();
    } catch (err) {
      area.innerHTML = `<div class="empty"><h3>Could not load the board</h3>${escapeHtml(err.message)}</div>`;
    }
  }

  function cardHtml(t) {
    const overdue = isOverdue(t.dueDate, t.status);
    const movable = canMove(t);
    return `
      <article class="kcard" draggable="${movable}" data-id="${t._id}">
        <div class="k-top">
          <span class="badge ${t.priority}">${PRIORITY_LABELS[t.priority]}</span>
          ${t.assignee ? avatarHtml(t.assignee) : ''}
        </div>
        <div class="k-title">${escapeHtml(t.title)}</div>
        <div class="k-foot">
          <span class="${overdue ? 'overdue' : ''}">${t.dueDate ? escapeHtml(formatDate(t.dueDate)) : 'No due date'}</span>
          <span>${t.assignee ? escapeHtml(t.assignee.name) : 'Unassigned'}</span>
        </div>
        ${movable ? `<select class="input move-select" data-move="${t._id}" aria-label="Move task">
          ${COLUMNS.map((c) => `<option value="${c}" ${c === t.status ? 'selected' : ''}>${TASK_STATUS_LABELS[c]}</option>`).join('')}
        </select>` : ''}
      </article>`;
  }

  function renderBoard() {
    area.innerHTML = `<div class="board">${COLUMNS.map((status) => {
      const cards = tasks.filter((t) => t.status === status);
      return `
        <section class="column" data-status="${status}">
          <header class="column-head">
            <span>${TASK_STATUS_LABELS[status]}</span>
            <span class="count">${cards.length}</span>
          </header>
          <div class="column-body" data-status="${status}">${cards.map(cardHtml).join('')}</div>
          <button class="btn btn-ghost btn-sm add-btn" data-add="${status}">+ Add task</button>
        </section>`;
    }).join('')}</div>`;
  }

  // ---------- Drag and drop ----------
  // Finds the card the dragged card should be placed in front of
  function cardAfter(container, y) {
    const cards = [...container.querySelectorAll('.kcard:not(.dragging)')];
    let closest = { offset: -Infinity, el: null };
    cards.forEach((el) => {
      const box = el.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) closest = { offset, el };
    });
    return closest.el;
  }

  function updateCounts() {
    $$('.column').forEach((col) => {
      $('.count', col).textContent = $$('.kcard', col).length;
    });
  }

  area.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.kcard');
    if (!card || card.getAttribute('draggable') !== 'true') return;
    draggingEl = card;
    dropped = false;
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.dataset.id);
  });

  area.addEventListener('dragover', (e) => {
    const body = e.target.closest('.column-body');
    if (!body || !draggingEl) return;
    e.preventDefault(); // allows dropping
    $$('.column').forEach((c) => c.classList.remove('over'));
    body.closest('.column').classList.add('over');
    const after = cardAfter(body, e.clientY);
    if (after) body.insertBefore(draggingEl, after);
    else body.appendChild(draggingEl);
  });

  area.addEventListener('drop', async (e) => {
    const body = e.target.closest('.column-body') || e.target.closest('.column')?.querySelector('.column-body');
    if (!body || !draggingEl) return;
    e.preventDefault();
    dropped = true;
    await saveMove(draggingEl.dataset.id, body.dataset.status, $$('.kcard', body).indexOf(draggingEl));
  });

  area.addEventListener('dragend', () => {
    if (draggingEl) draggingEl.classList.remove('dragging');
    draggingEl = null;
    $$('.column').forEach((c) => c.classList.remove('over'));
    updateCounts();
    // Released outside a column: put the card back where it was
    if (!dropped) loadBoard();
  });

  async function saveMove(id, status, position) {
    try {
      await API.put(`/tasks/${id}/move`, { status, position });
      toast('Task moved');
    } catch (err) {
      toast(err.message, 'error');
    }
    loadBoard(); // always redraw from the server so the board is never out of sync
  }

  // Touch devices cannot drag, so each card has a "move to" dropdown
  area.addEventListener('change', (e) => {
    const id = e.target.dataset.move;
    if (!id) return;
    saveMove(id, e.target.value, 0);
  });

  // ---------- Add task ----------
  function fillAssignees() {
    const project = projects.find((p) => p._id === projectId);
    $('#assignee').innerHTML =
      '<option value="">Unassigned</option>' +
      (project ? project.members : [])
        .map((m) => `<option value="${m._id}">${escapeHtml(m.name)}</option>`)
        .join('');
  }

  function openAdd(status) {
    if (!projectId) {
      toast('Create or join a project first', 'error');
      return;
    }
    newStatus = status;
    $('#addTitle').textContent = `New task · ${TASK_STATUS_LABELS[status]}`;
    $('#formError').classList.add('hidden');
    $('#title').value = '';
    $('#priority').value = 'medium';
    $('#dueDate').value = '';
    fillAssignees();
    openModal('addModal');
    $('#title').focus();
  }

  $('#newBtn').addEventListener('click', () => openAdd('todo'));
  $('#cancelBtn').addEventListener('click', () => closeModal('addModal'));
  $('#closeX').addEventListener('click', () => closeModal('addModal'));
  area.addEventListener('click', (e) => {
    if (e.target.dataset.add) openAdd(e.target.dataset.add);
  });

  $('#addForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = $('#formError');
    const button = $('#saveBtn');
    errorBox.classList.add('hidden');
    button.disabled = true;
    try {
      await API.post('/tasks', {
        project: projectId,
        title: $('#title').value.trim(),
        assignee: $('#assignee').value || null,
        priority: $('#priority').value,
        dueDate: $('#dueDate').value || null,
        status: newStatus,
      });
      closeModal('addModal');
      toast('Task created');
      loadBoard();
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

  projectSelect.innerHTML = projects.length
    ? projects.map((p) => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('')
    : '<option value="">No projects</option>';

  const wanted = new URLSearchParams(window.location.search).get('project');
  projectId = projects.some((p) => p._id === wanted) ? wanted : projects.length ? projects[0]._id : '';
  projectSelect.value = projectId;

  projectSelect.addEventListener('change', () => {
    projectId = projectSelect.value;
    history.replaceState(null, '', `?project=${projectId}`);
    loadBoard();
  });

  loadBoard();
})();
