(function () {
  'use strict';

  const panel = window.MemberPanel;
  const pageSize = 10;
  const searchInput = document.getElementById('fine-search');
  let page = 1;

  async function loadFines() {
    const count = document.getElementById('fine-count');
    count.textContent = 'Loading your fine records…';
    const params = new URLSearchParams({
      search: searchInput.value.trim(),
      page: String(page),
      limit: String(pageSize)
    });
    try {
      const result = await panel.request(`/member/fines?${params.toString()}`);
      const body = document.getElementById('fine-rows');
      if (!result.data.length) {
        body.innerHTML = '<tr><td colspan="7" class="member-empty">You have no fine records.</td></tr>';
      } else {
        body.innerHTML = result.data.map(function (fine) {
          return `<tr>
            <td class="primary-cell">${panel.escapeHtml(fine.book_title)}</td>
            <td>${panel.escapeHtml(fine.accession_number)}</td>
            <td>${panel.formatDate(fine.fine_date)}</td>
            <td>${panel.escapeHtml(panel.formatMoney(fine.amount))}</td>
            <td>${panel.escapeHtml(panel.formatMoney(fine.paid_amount))}</td>
            <td>${panel.escapeHtml(panel.formatMoney(fine.balance_due))}</td>
            <td><span class="member-status ${panel.escapeHtml(fine.payment_status)}">${panel.escapeHtml(fine.payment_status)}</span></td>
          </tr>`;
        }).join('');
      }
      count.textContent = `${result.pagination.total} fine record${result.pagination.total === 1 ? '' : 's'}`;
      const controls = document.getElementById('fine-pagination');
      controls.innerHTML = panel.paginationMarkup(result.pagination.page, result.pagination.totalPages);
      controls.querySelectorAll('[data-page]').forEach(function (button) {
        button.addEventListener('click', function () {
          page = Number(button.dataset.page);
          loadFines();
        });
      });
    } catch (error) {
      document.getElementById('fine-rows').innerHTML =
        `<tr><td colspan="7" class="member-error">${panel.escapeHtml(error.message)}</td></tr>`;
      count.textContent = 'Could not load your fine records';
    }
  }

  document.getElementById('clear-fine-search').addEventListener('click', function () {
    searchInput.value = '';
    page = 1;
    loadFines();
  });
  searchInput.addEventListener('input', function () {
    window.clearTimeout(searchInput.searchTimer);
    searchInput.searchTimer = window.setTimeout(function () {
      page = 1;
      loadFines();
    }, 250);
  });

  panel.ready.then(function (user) {
    if (user) {
      loadFines();
    }
  });
})();
