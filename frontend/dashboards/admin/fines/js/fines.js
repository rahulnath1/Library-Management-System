(function () {
  'use strict';

  const panel = window.AdminPanel;
  const pageSize = 10;
  const state = { page: 1, search: '', status: '', currentFine: null };
  const rows = document.getElementById('fine-rows');
  const count = document.getElementById('fine-count');
  const pagination = document.getElementById('fine-pagination');
  const dialog = document.getElementById('payment-dialog');
  const form = document.getElementById('payment-form');

  function renderFines(fines) {
    if (fines.length === 0) {
      rows.innerHTML = '<tr><td colspan="8"><div class="table-state">No fines match your filters.</div></td></tr>';
      return;
    }
    rows.innerHTML = fines.map((fine) => {
      const balance = Number(fine.balance_due);
      const status = fine.payment_status;
      const action = balance > 0
        ? `<button class="button button-secondary" type="button" data-payment="${fine.fine_id}" data-balance="${balance}" data-member="${panel.escapeHtml(fine.member_name)}" data-book="${panel.escapeHtml(fine.book_title)}">Record payment</button>`
        : '<span class="form-hint">Settled</span>';
      return `<tr>
        <td class="primary-cell">${panel.escapeHtml(fine.member_name)}</td>
        <td>${panel.escapeHtml(fine.book_title)}</td>
        <td>${panel.escapeHtml(panel.formatDate(fine.fine_date))}</td>
        <td>${panel.escapeHtml(panel.formatMoney(fine.amount))}</td>
        <td>${panel.escapeHtml(panel.formatMoney(fine.paid_amount))}</td>
        <td class="primary-cell">${panel.escapeHtml(panel.formatMoney(balance))}</td>
        <td><span class="status-pill status-${status}">${panel.escapeHtml(status)}</span></td>
        <td>${action}</td>
      </tr>`;
    }).join('');
  }

  async function loadFines() {
    rows.innerHTML = '<tr><td colspan="8"><div class="table-state"><span class="loading-indicator"></span>Loading fines…</div></td></tr>';
    try {
      const params = new URLSearchParams({
        page: String(state.page),
        limit: String(pageSize),
        search: state.search,
        status: state.status
      });
      const response = await panel.request(`/admin/fines?${params.toString()}`);
      renderFines(response.data);
      count.textContent = `${response.pagination.total} fine${response.pagination.total === 1 ? '' : 's'} found`;
      pagination.innerHTML = panel.paginationMarkup(
        response.pagination.page,
        response.pagination.totalPages
      );
    } catch (error) {
      rows.innerHTML = `<tr><td colspan="8"><div class="table-state is-error">${panel.escapeHtml(error.message)}</div></td></tr>`;
      count.textContent = 'Could not load fines';
      pagination.innerHTML = '';
    }
  }

  function openPayment(fineId, balance, member, book) {
    state.currentFine = fineId;
    document.getElementById('payment-error').hidden = true;
    document.getElementById('payment-error').textContent = '';
    document.getElementById('payment-context').textContent = `${member} - ${book}`;
    document.getElementById('payment-balance').textContent = `Outstanding balance: ${panel.formatMoney(balance)}`;
    const amount = document.getElementById('payment-amount');
    amount.value = '';
    amount.max = balance.toFixed(2);
    dialog.showModal();
  }

  async function savePayment(event) {
    event.preventDefault();
    const error = document.getElementById('payment-error');
    error.textContent = '';
    error.hidden = true;
    const button = document.getElementById('save-payment');
    button.disabled = true;
    try {
      const amount = document.getElementById('payment-amount').value;
      await panel.request(`/admin/fines/${state.currentFine}/payment`, 'POST', { amount });
      dialog.close();
      panel.showToast('Fine payment recorded.', 'success');
      await loadFines();
    } catch (requestError) {
      error.textContent = requestError.message || 'Payment could not be recorded.';
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  }

  rows.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-payment]');
    if (!button) {
      return;
    }
    openPayment(
      button.dataset.payment,
      Number(button.dataset.balance),
      button.dataset.member,
      button.dataset.book
    );
  });
  form.addEventListener('submit', savePayment);
  document.getElementById('fine-search').addEventListener('input', function (event) {
    window.clearTimeout(loadFines.searchTimer);
    loadFines.searchTimer = window.setTimeout(function () {
      state.search = event.target.value.trim();
      state.page = 1;
      loadFines();
    }, 250);
  });
  document.getElementById('fine-status-filter').addEventListener('change', function (event) {
    state.status = event.target.value;
    state.page = 1;
    loadFines();
  });
  document.getElementById('clear-fine-filters').addEventListener('click', function () {
    document.getElementById('fine-search').value = '';
    document.getElementById('fine-status-filter').value = '';
    state.search = '';
    state.status = '';
    state.page = 1;
    loadFines();
  });
  pagination.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled) {
      return;
    }
    state.page = Number(button.dataset.page);
    loadFines();
  });
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', function () {
      document.getElementById(button.dataset.close).close();
    });
  });

  window.AdminPanel.ready.then(function (user) {
    if (user) {
      loadFines();
    }
  });
})();
