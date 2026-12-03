(function () {
  'use strict';

  const panel = window.MemberPanel;
  const statsElement = document.getElementById('member-stats');
  const definitions = [
    { key: 'active_loans', label: 'Active loans', note: 'Books not yet returned', money: false },
    { key: 'pending_reservations', label: 'Pending reservations', note: 'Waiting for an available copy', money: false },
    { key: 'outstanding_fine_balance', label: 'Outstanding fines', note: 'Remaining balance', money: true }
  ];

  function renderStats(stats) {
    statsElement.innerHTML = definitions.map(function (item) {
      const value = Number(stats[item.key]);
      return `<article class="member-stat">
        <div class="member-stat-label">${item.label}</div>
        <div class="member-stat-value">${item.money
          ? panel.escapeHtml(panel.formatMoney(value))
          : Number.isFinite(value) ? value.toLocaleString() : '—'}</div>
        <div class="member-stat-note">${item.note}</div>
      </article>`;
    }).join('');
  }

  panel.ready.then(async function (user) {
    if (!user) {
      return;
    }
    try {
      const response = await panel.request('/member/dashboard-stats');
      renderStats(response.data);
    } catch (error) {
      statsElement.innerHTML = `<p class="member-error" role="alert">${panel.escapeHtml(error.message)}</p>`;
    }
  });
})();
