(async function () {
  const user = await initShell('team');
  if (!user) return;

  const isAdmin = user.role === 'admin';
  let users = [];
  const area = $('#teamArea');

  if (isAdmin) $('#addBtn').classList.remove('hidden');
  else $('#teamNote').textContent = 'You can see teammates who share a project with you. Only admins can change roles.';

  async function load() {
    try {
      users = (await API.get('/users')).users;
      render();
    } catch (err) {
      area.innerHTML = `<div class="empty"><h3>Could not load the team</h3>${escapeHtml(err.message)}</div>`;
    }
  }

  function render() {
    area.innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>Member</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
      <tbody>${users.map((u) => `<tr>
        <td><span class="cell-user">${avatarHtml(u)}<strong>${escapeHtml(u.name)}</strong>${u._id === user._id ? ' <span class="muted">(you)</span>' : ''}</span></td>
        <td class="muted">${escapeHtml(u.email)}</td>
        <td>${isAdmin
          ? `<select class="input status-select" data-role="${u._id}">
              ${Object.entries(ROLE_LABELS).map(([v, l]) => `<option value="${v}" ${v === u.role ? 'selected' : ''}>${l}</option>`).join('')}
            </select>`
          : `<span class="badge ${u.role}">${ROLE_LABELS[u.role]}</span>`}</td>
        <td class="muted">${escapeHtml(formatDate(u.createdAt))}</td>
      </tr>`).join('')}</tbody></table></div>`;
  }

  area.addEventListener('change', async (e) => {
    const id = e.target.dataset.role;
    if (!id) return;
    try {
      await API.put(`/users/${id}/role`, { role: e.target.value });
      toast('Role updated');
      if (id === user._id) { Auth.clear(); window.location.href = '/pages/login.html'; return; }
    } catch (err) { toast(err.message, 'error'); }
    load();
  });

  $('#addBtn').addEventListener('click', () => {
    $('#formError').classList.add('hidden');
    $('#memberForm').reset();
    openModal('memberModal');
  });
  $('#cancelBtn').addEventListener('click', () => closeModal('memberModal'));
  $('#closeX').addEventListener('click', () => closeModal('memberModal'));

  $('#memberForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = $('#formError');
    const button = $('#saveBtn');
    errorBox.classList.add('hidden');
    button.disabled = true;
    try {
      await API.post('/users', {
        name: $('#name').value.trim(),
        email: $('#email').value.trim(),
        password: $('#password').value,
        role: $('#role').value,
      });
      closeModal('memberModal');
      toast('Member added. Share the temporary password with them.');
      load();
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove('hidden');
    } finally { button.disabled = false; }
  });

  load();
})();
