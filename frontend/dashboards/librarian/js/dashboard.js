(function () {
  'use strict';

  const panel = window.LibrarianPanel;
  const statsElement = document.getElementById('librarian-stats');
  const statDefinitions = [
    { key: 'total_books', label: 'Books in catalogue', note: 'Distinct book records' },
    { key: 'available_copies', label: 'Available copies', note: 'Ready to issue' },
    { key: 'active_members', label: 'Active members', note: 'Eligible member accounts' },
    { key: 'active_loans', label: 'Active loans', note: 'Currently not returned' },
    { key: 'overdue_loans', label: 'Overdue loans', note: 'Past their due date' }
  ];

  function renderStats(stats) {
    statsElement.innerHTML = statDefinitions.map(function (item) {
      const value = Number(stats[item.key]);
      return `<article class="librarian-stat">
        <div class="librarian-stat-label">${item.label}</div>
        <div class="librarian-stat-value">${Number.isFinite(value) ? value.toLocaleString() : '—'}</div>
        <div class="librarian-stat-note">${item.note}</div>
      </article>`;
    }).join('');
  }

  panel.ready.then(async function (user) {
    if (!user) {
      return;
    }
    try {
      const response = await panel.request('/librarian/dashboard-stats');
      renderStats(response.data);
    } catch (error) {
      statsElement.innerHTML = `<p class="librarian-error" role="alert">${panel.escapeHtml(error.message)}</p>`;
    }
  });
})();
