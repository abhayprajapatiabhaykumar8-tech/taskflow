(async function () {
  const user = await initShell('reports');
  if (!user) return;

  let data = null;
  const charts = [];
  const monthsSelect = $('#months');

  function monthLabel(key) {
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
  }

  function drawCharts() {
    charts.splice(0).forEach((c) => c.destroy());
    if (typeof Chart === 'undefined') {
      $('#chartNote').textContent = 'Charts could not load (Chart.js needs an internet connection).';
      return;
    }
    $('#chartNote').textContent = '';
    Chart.defaults.color = cssVar('--muted');
    Chart.defaults.borderColor = cssVar('--border');
    const accent = cssVar('--accent');
    const success = cssVar('--success');

    charts.push(new Chart($('#monthlyChart'), {
      type: 'line',
      data: {
        labels: data.months.map((m) => monthLabel(m.month)),
        datasets: [
          { label: 'Created', data: data.months.map((m) => m.created), borderColor: accent, backgroundColor: accent, tension: 0.3 },
          { label: 'Completed', data: data.months.map((m) => m.completed), borderColor: success, backgroundColor: success, tension: 0.3 },
        ],
      },
      options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { position: 'bottom' } } },
    }));

    charts.push(new Chart($('#teamChart'), {
      type: 'bar',
      data: {
        labels: data.productivity.map((p) => p.name),
        datasets: [
          { label: 'Assigned', data: data.productivity.map((p) => p.total), backgroundColor: accent, borderRadius: 6 },
          { label: 'Completed', data: data.productivity.map((p) => p.completed), backgroundColor: success, borderRadius: 6 },
        ],
      },
      options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { position: 'bottom' } } },
    }));

    const p = data.priority;
    if (p.low + p.medium + p.high + p.urgent > 0) {
      charts.push(new Chart($('#priorityChart'), {
        type: 'doughnut',
        data: {
          labels: ['Low', 'Medium', 'High', 'Urgent'],
          datasets: [{ data: [p.low, p.medium, p.high, p.urgent],
            backgroundColor: [cssVar('--muted'), accent, cssVar('--warning'), cssVar('--danger')], borderWidth: 0 }],
        },
        options: { maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom' } } },
      }));
    }
  }

  async function load() {
    try {
      data = await API.get(`/reports/summary?months=${monthsSelect.value}`);
    } catch (err) { toast(err.message, 'error'); return; }
    const t = data.totals;
    $('#stats').innerHTML = [
      ['Total tasks', t.total, ''], ['Completed', t.completed, 'good'], ['Completion rate', `${t.completionRate}%`, ''],
    ].map(([l, v, c]) => `<div class="stat ${c}"><div class="label">${l}</div><div class="value">${v}</div></div>`).join('');
    $('#teamNote').textContent = data.productivity.length ? '' : 'No assigned tasks yet.';
    drawCharts();
  }

  monthsSelect.addEventListener('change', load);
  window.addEventListener('themechange', () => data && drawCharts());

  // The CSV needs the login token, so it is fetched with fetch() and saved as a file
  $('#exportBtn').addEventListener('click', async () => {
    try {
      const res = await fetch('/api/reports/export.csv', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'taskflow-tasks.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast('CSV downloaded');
    } catch (err) { toast(err.message, 'error'); }
  });

  load();
})();
