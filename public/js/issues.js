(async function () {
  const user = await initShell('issues');
  if (!user) return;

  let projects = [];
  let issues = [];
  let editingId = null;
  let openIssueId = null;

  const area = $('#issueArea');
  const filters = {
    search: $('#search'), project: $('#projectFilter'), status: $('#statusFilter'),
    priority: $('#priorityFilter'), assignee: $('#assigneeFilter'),
  };

  const options = (labels, selected) =>
    Object.entries(labels)
      .map(([v, l]) => `<option value="${v}" ${v === selected ? 'selected' : ''}>${l}</option>`).join('');

  const canEditAll = (i) =>
    user.role === 'admin' || i.project.owner === user._id || i.reporter._id === user._id;
  const canChangeStatus = (i) => canEditAll(i) || (i.assignee && i.assignee._id === user._id);

  // ---------- List ----------
  async function loadIssues() {
    area.innerHTML = '<div class="skeleton"></div>';
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, el]) => { if (el.value.trim()) params.set(key, el.value.trim()); });
    try {
      issues = (await API.get('/issues?' + params.toString())).issues;
      render();
    } catch (err) {
      area.innerHTML = `<div class="empty"><h3>Could not load issues</h3>${escapeHtml(err.message)}</div>`;
    }
  }

  function render() {
    if (!issues.length) {
      const filtered = Object.values(filters).some((f) => f.value);
      area.innerHTML = `<div class="empty"><h3>${filtered ? 'No issues match your filters' : 'No issues reported'}</h3>
        ${filtered ? 'Try different filters.' : 'Click "Report issue" to log a bug.'}</div>`;
      return;
    }
    area.innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>Issue</th><th>Priority</th><th>Status</th><th>Reporter</th><th>Assignee</th><th>Reported</th><th></th></tr></thead>
      <tbody>${issues.map(rowHtml).join('')}</tbody></table></div>`;
  }

  function rowHtml(i) {
    return `<tr>
      <td><a href="#" data-view="${i._id}"><strong>${escapeHtml(i.title)}</strong></a>
        <div class="muted small">${escapeHtml(i.project.name)}</div></td>
      <td><span class="badge ${i.priority}">${PRIORITY_LABELS[i.priority]}</span></td>
      <td><select class="input status-select" data-status="${i._id}" ${canChangeStatus(i) ? '' : 'disabled'}>
        ${options(ISSUE_STATUS_LABELS, i.status)}</select></td>
      <td>${escapeHtml(i.reporter.name)}</td>
      <td>${i.assignee ? `<span class="cell-user">${avatarHtml(i.assignee)}${escapeHtml(i.assignee.name)}</span>` : '<span class="muted">Unassigned</span>'}</td>
      <td class="muted">${escapeHtml(timeAgo(i.createdAt))}</td>
      <td><div class="cell-actions">
        <button class="btn btn-ghost btn-sm" data-view="${i._id}">Open</button>
        ${canEditAll(i) ? `<button class="btn btn-ghost btn-sm" data-edit="${i._id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-delete="${i._id}">Delete</button>` : ''}
      </div></td></tr>`;
  }

  let timer;
  filters.search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(loadIssues, 300); });
  ['project', 'status', 'priority', 'assignee'].forEach((k) => filters[k].addEventListener('change', loadIssues));

  area.addEventListener('change', async (e) => {
    const id = e.target.dataset.status;
    if (!id) return;
    try {
      await API.put(`/issues/${id}`, { status: e.target.value });
      toast('Status updated');
    } catch (err) { toast(err.message, 'error'); }
    loadIssues();
  });

  area.addEventListener('click', async (e) => {
    const { view, edit, delete: del } = e.target.closest('[data-view],[data-edit],[data-delete]')?.dataset || {};
    if (view) { e.preventDefault(); openDetail(view); }
    if (edit) openForm(issues.find((i) => i._id === edit));
    if (del) {
      const issue = issues.find((i) => i._id === del);
      if (!confirm(`Delete issue "${issue.title}"?`)) return;
      try { await API.del(`/issues/${del}`); toast('Issue deleted'); loadIssues(); }
      catch (err) { toast(err.message, 'error'); }
    }
  });

  // ---------- Report / edit form ----------
  function fillAssignees(projectId, selectedId) {
    const project = projects.find((p) => p._id === projectId);
    $('#assignee').innerHTML = '<option value="">Unassigned</option>' +
      (project ? project.members : [])
        .map((m) => `<option value="${m._id}" ${m._id === selectedId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('');
  }

  function openForm(issue) {
    if (!issue && !projects.length) { toast('Create or join a project first', 'error'); return; }
    editingId = issue ? issue._id : null;
    $('#formTitle').textContent = issue ? 'Edit issue' : 'Report an issue';
    $('#formError').classList.add('hidden');
    $('#title').value = issue ? issue.title : '';
    $('#description').value = issue ? issue.description : '';
    $('#priority').value = issue ? issue.priority : 'medium';

    const select = $('#project');
    select.innerHTML = projects.map((p) => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('');
    select.value = issue ? issue.project._id : filters.project.value || projects[0]._id;
    select.disabled = !!issue;
    fillAssignees(select.value, issue && issue.assignee ? issue.assignee._id : '');
    openModal('issueModal');
  }

  $('#project').addEventListener('change', (e) => fillAssignees(e.target.value, ''));
  $('#newBtn').addEventListener('click', () => openForm(null));
  $('#cancelBtn').addEventListener('click', () => closeModal('issueModal'));
  $('#closeX').addEventListener('click', () => closeModal('issueModal'));

  $('#issueForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = $('#formError');
    const button = $('#saveBtn');
    errorBox.classList.add('hidden');
    const payload = {
      title: $('#title').value.trim(),
      description: $('#description').value.trim(),
      assignee: $('#assignee').value || null,
      priority: $('#priority').value,
    };
    if (!editingId) payload.project = $('#project').value;
    button.disabled = true;
    try {
      if (editingId) await API.put(`/issues/${editingId}`, payload);
      else await API.post('/issues', payload);
      closeModal('issueModal');
      toast(editingId ? 'Issue updated' : 'Issue reported');
      loadIssues();
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove('hidden');
    } finally { button.disabled = false; }
  });

  // ---------- Detail view with comments ----------
  async function openDetail(id) {
    openIssueId = id;
    $('#detailBody').innerHTML = '<div class="skeleton"></div>';
    openModal('detailModal');
    try {
      const [{ issue }, { comments }] = await Promise.all([
        API.get(`/issues/${id}`), API.get(`/issues/${id}/comments`),
      ]);
      drawDetail(issue, comments);
    } catch (err) {
      $('#detailBody').innerHTML = `<div class="form-error">${escapeHtml(err.message)}</div>`;
    }
  }

  function drawDetail(issue, comments) {
    const canStatus = canChangeStatus(issue);
    const resolved = ['resolved', 'closed'].includes(issue.status);
    $('#detailBody').innerHTML = `
      <div class="modal-head"><h2>${escapeHtml(issue.title)}</h2>
        <button class="icon-btn" data-close="detailModal" aria-label="Close">✕</button></div>
      <div class="issue-meta">
        <span class="badge ${issue.status}">${ISSUE_STATUS_LABELS[issue.status]}</span>
        <span class="badge ${issue.priority}">${PRIORITY_LABELS[issue.priority]}</span>
        <span>Project: ${escapeHtml(issue.project.name)}</span>
        <span>Reported by ${escapeHtml(issue.reporter.name)} · ${escapeHtml(timeAgo(issue.createdAt))}</span>
        <span>Assignee: ${issue.assignee ? escapeHtml(issue.assignee.name) : 'Unassigned'}</span>
      </div>
      <p class="issue-desc">${escapeHtml(issue.description) || 'No description provided.'}</p>
      ${canStatus ? `<div class="inline-actions">
        <select class="input" id="detailStatus">${options(ISSUE_STATUS_LABELS, issue.status)}</select>
        ${resolved ? '' : '<button class="btn btn-sm" id="resolveBtn">Mark as resolved</button>'}
      </div>` : ''}
      <div class="comments">
        <h3>Comments (${comments.length})</h3>
        ${comments.map((c) => `<div class="comment">${avatarHtml(c.author)}
          <div class="bubble"><div class="who">${escapeHtml(c.author.name)} · ${escapeHtml(timeAgo(c.createdAt))}</div>
          <p>${escapeHtml(c.body)}</p></div></div>`).join('') || '<p class="muted" style="margin-top:8px">No comments yet.</p>'}
        <form id="commentForm" style="margin-top:14px">
          <textarea class="input" id="commentBody" maxlength="1000" placeholder="Write a comment..."></textarea>
          <div class="modal-foot"><button class="btn btn-sm" type="submit">Add comment</button></div>
        </form>
      </div>`;

    const setStatus = async (status) => {
      try { await API.put(`/issues/${issue._id}`, { status }); toast('Status updated'); }
      catch (err) { toast(err.message, 'error'); }
      openDetail(issue._id);
      loadIssues();
    };
    $('#detailStatus')?.addEventListener('change', (e) => setStatus(e.target.value));
    $('#resolveBtn')?.addEventListener('click', () => setStatus('resolved'));

    $('#commentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = $('#commentBody').value.trim();
      if (!text) return;
      try { await API.post(`/issues/${issue._id}/comments`, { body: text }); openDetail(issue._id); }
      catch (err) { toast(err.message, 'error'); }
    });
  }

  $('#detailBody').addEventListener('click', (e) => {
    if (e.target.dataset.close) closeModal(e.target.dataset.close);
  });

  // ---------- Start ----------
  try { projects = (await API.get('/projects')).projects; } catch (err) { toast(err.message, 'error'); }
  filters.project.innerHTML = '<option value="">All projects</option>' +
    projects.map((p) => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('');
  const wanted = new URLSearchParams(window.location.search).get('project');
  if (wanted && projects.some((p) => p._id === wanted)) filters.project.value = wanted;
  loadIssues();
})();
