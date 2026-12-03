(function () {
  'use strict';

  const panel = window.MemberPanel;
  const pageSize = 10;
  const searchInput = document.getElementById('loan-search');
  const statusFilter = document.getElementById('loan-status-filter');
  let page = 1;

  async function loadLoans() {
    const count = document.getElementById('loan-count');
    count.textContent = 'Loading your loans…';
    const params = new URLSearchParams({
      search: searchInput.value.trim(),
      status: statusFilter.value,
      page: String(page),
      limit: String(pageSize)
    });
    try {
      const result = await panel.request(`/member/loans?${params.toString()}`);
      const body = document.getElementById('loan-rows');
      if (!result.data.length) {
        body.innerHTML = '<tr><td colspan="6" class="member-empty">No loans match this filter.</td></tr>';
      } else {
        body.innerHTML = result.data.map(function (loan) {
          const overdue = loan.loan_status === 'overdue';
          const status = loan.loan_status;
          return `<tr${overdue ? ' class="member-row-overdue"' : ''}>
            <td class="primary-cell">${panel.escapeHtml(loan.book_title)}</td>
            <td>${panel.escapeHtml(loan.accession_number)}</td>
            <td>${panel.formatDate(loan.issue_date)}</td>
            <td>${panel.formatDate(loan.due_date)}</td>
            <td>${panel.formatDate(loan.return_date)}</td>
            <td><span class="member-status ${panel.escapeHtml(status)}">${panel.escapeHtml(status)}</span></td>
          </tr>`;
        }).join('');
      }
      count.textContent = `${result.pagination.total} loan${result.pagination.total === 1 ? '' : 's'}`;
      const controls = document.getElementById('loan-pagination');
      controls.innerHTML = panel.paginationMarkup(result.pagination.page, result.pagination.totalPages);
      controls.querySelectorAll('[data-page]').forEach(function (button) {
        button.addEventListener('click', function () {
          page = Number(button.dataset.page);
          loadLoans();
        });
      });
    } catch (error) {
      document.getElementById('loan-rows').innerHTML =
        `<tr><td colspan="6" class="member-error">${panel.escapeHtml(error.message)}</td></tr>`;
      count.textContent = 'Could not load your loans';
    }
  }

  document.getElementById('clear-loan-filters').addEventListener('click', function () {
    searchInput.value = '';
    statusFilter.value = '';
    page = 1;
    loadLoans();
  });
  searchInput.addEventListener('input', function () {
    window.clearTimeout(searchInput.searchTimer);
    searchInput.searchTimer = window.setTimeout(function () {
      page = 1;
      loadLoans();
    }, 250);
  });
  statusFilter.addEventListener('change', function () {
    page = 1;
    loadLoans();
  });

  panel.ready.then(function (user) {
    if (user) {
      loadLoans();
    }
  });
})();
