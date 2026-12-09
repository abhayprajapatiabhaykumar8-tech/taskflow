(async function () {
  const user = await initShell('projects');
  if (!user) return;

  const box = $('#detail');
  const id = new URLSearchParams(window.location.search).get('id');

  if (!id) {
    box.innerHTML = '<div class="empty"><h3>No project selected</h3><a href="/pages/projects.html">Back to projects</a></div>';
    return;
  }

  try {
    const { project: p } = await API.get(`/projects/${id}`);
    document.title = `${p.name} · TaskFlow`;
    const overdue = isOverdue(p.deadline, p.status);

    box.innerHTML = `
      <a class="back" href="/pages/projects.html">← Back to projects</a>
      <div class="page-head">
        <div>
          <h1>${escapeHtml(p.name)}</h1>
          <p>Created ${escapeHtml(formatDate(p.createdAt))} by ${escapeHtml(p.owner.name)}</p>
        </div>
        <span class="badge ${p.status}">${STATUS_LABELS[p.status]}</span>
      </div>

      <div class="detail-grid">
        <div class="card">
          <h2>Overview</h2>
          <p class="muted" style="margin:10px 0 18px;white-space:pre-wrap">${escapeHtml(p.description) || 'No description'}</p>
          <dl class="kv">
            <dt>Deadline</dt>
            <dd class="${overdue ? 'overdue' : ''}">${escapeHtml(formatDate(p.deadline))}${overdue ? ' (overdue)' : ''}</dd>
            <dt>Status</dt><dd>${STATUS_LABELS[p.status]}</dd>
            <dt>Owner</dt><dd>${escapeHtml(p.owner.name)}</dd>
            <dt>Last updated</dt><dd>${escapeHtml(formatDate(p.updatedAt))}</dd>
          </dl>
        </div>

        <div class="card">
          <h2>Team (${p.members.length})</h2>
          <ul class="member-list">
            ${p.members.map((m) => `
              <li>${avatarHtml(m)}
                <div>${escapeHtml(m.name)}${m._id === p.owner._id ? ' · Owner' : ''}
                  <small>${escapeHtml(m.role)}</small></div>
              </li>`).join('')}
          </ul>
        </div>
      </div>

      <div class="tabs">
        <span class="tab active">Overview</span>
        <a class="tab" href="/pages/tasks.html?project=${p._id}">Tasks</a>
        <a class="tab" href="/pages/kanban.html?project=${p._id}">Board</a>
        <a class="tab" href="/pages/issues.html?project=${p._id}">Issues</a>
      </div>
      <div class="empty"><h3>Looking for this project's work?</h3>Open the <a href="/pages/tasks.html?project=${p._id}">Tasks tab</a> for the list or the <a href="/pages/kanban.html?project=${p._id}">Board</a> to drag tasks between columns. Report bugs in the <a href="/pages/issues.html?project=${p._id}">Issues tab</a>.</div>
    `;
  } catch (err) {
    box.innerHTML = `<div class="empty"><h3>Cannot open this project</h3>${escapeHtml(err.message)}<br><br><a href="/pages/projects.html">Back to projects</a></div>`;
  }
})();
