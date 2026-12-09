(async function () {
  const user = await initShell('dashboard');
  if (!user) return;

  let data = null;
  const charts = [];

  const ACTION_LABEL = { created: 'created', moved: 'moved', updated: 'updated', commented: 'commented', status: 'updated', deleted: 'deleted' };

  function drawStats(s) {
    const cards = [
      ['Projects', s.totalProjects, ''],
      ['Total tasks', s.totalTasks, ''],
      ['Completed', s.completedTasks, 'good'],
      ['Pending', s.pendingTasks, ''],
      ['Overdue', s.overdueTasks, s.overdueTasks ? 'warn' : ''],
      ['Open issues', s.openIssues, s.openIssues ? 'warn' : ''],
    ];
    $('#stats').innerHTML = cards
      .map(([label, value, cls]) => `<div class="stat ${cls}"><div class="label">${label}</div><div class="value">${value}</div></div>`)
      .join('');
  }

  function drawActivity(list) {
    $('#activity').innerHTML = list.length
      ? list.map((a) => `
        <li>${avatarHtml(a.actor)}
          <div><strong>${escapeHtml(a.actor.name)}</strong> ${escapeHtml(a.message)}
            <div class="when">${escapeHtml(a.project.name)} · ${timeAgo(a.createdAt)}</div></div>
        </li>`).join('')
      : '<li class="muted">No activity yet. Create a project or task to get started.</li>';
  }

  function drawCharts() {
    charts.splice(0).forEach((c) => c.destroy());
    if (typeof Chart === 'undefined') {
      $('#statusNote').textContent = 'Charts could not load (Chart.js needs an internet connection).';
      return;
    }
    Chart.defaults.color = cssVar('--muted');
    Chart.defaults.borderColor = cssVar('--border');

    const t = data.tasksByStatus;
    const empty = t.todo + t.in_progress + t.completed === 0;
    $('#statusNote').textContent = empty ? 'No tasks yet.' : '';
    $('#progressNote').textContent = data.projectProgress.length ? '' : 'No projects yet.';

    if (!empty) {
      charts.push(new Chart($('#statusChart'), {
        type: 'doughnut',
        data: {
          labels: ['To Do', 'In Progress', 'Completed'],
          datasets: [{ data: [t.todo, t.in_progress, t.completed],
            backgroundColor: [cssVar('--muted'), cssVar('--warning'), cssVar('--success')], borderWidth: 0 }],
        },
        options: { maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'bottom' } } },
      }));
    }

    if (data.projectProgress.length) {
      charts.push(new Chart($('#progressChart'), {
        type: 'bar',
        data: {
          labels: data.projectProgress.map((p) => p.name),
          datasets: [{ label: '% complete', data: data.projectProgress.map((p) => p.percent),
            backgroundColor: cssVar('--accent'), borderRadius: 6 }],
        },
        options: {
          indexAxis: 'y', maintainAspectRatio: false,
          scales: { x: { min: 0, max: 100 } }, plugins: { legend: { display: false } },
        },
      }));
    }
  }

  try {
    data = await API.get('/dashboard');
  } catch (err) {
    toast(err.message, 'error');
    return;
  }
  drawStats(data.stats);
  drawActivity(data.activities);
  drawCharts();
  window.addEventListener('themechange', drawCharts);
})();
