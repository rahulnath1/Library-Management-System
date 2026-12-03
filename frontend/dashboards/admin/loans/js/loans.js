(function () {
  'use strict';

  const panel = window.AdminPanel;
  const pageSize = 10;
  const state = { page: 1, search: '', status: '' };
  const rows = document.getElementById('loan-rows');
  const count = document.getElementById('loan-count');
  const pagination = document.getElementById('loan-pagination');
  const dialog = document.getElementById('issue-dialog');
  const form = document.getElementById('issue-form');

  function showIssueError(message) {
    const error = document.getElementById('issue-error');
    error.textContent = message || '';
    error.hidden = !message;
  }

  function renderLoans(loans) {
    if (loans.length === 0) {
      rows.innerHTML = '<tr><td colspan="8"><div class="table-state">No loans match your filters.</div></td></tr>';
      return;
    }
    rows.innerHTML = loans.map((loan) => {
      const overdue = loan.loan_status === 'overdue';
      const status = loan.loan_status;
      const action = loan.return_date
        ? '<span class="form-hint">History kept</span>'
        : `<button class="button button-secondary" type="button" data-return="${loan.loan_id}">Return</button>`;
      return `<tr class="${overdue ? 'overdue-row' : ''}">
        <td class="primary-cell">${panel.escapeHtml(loan.member_name)}<br><span class="form-hint">${panel.escapeHtml(loan.member_email)}</span></td>
        <td>${panel.escapeHtml(loan.book_title)}</td>
        <td>${panel.escapeHtml(loan.accession_number)}</td>
        <td>${panel.escapeHtml(panel.formatDate(loan.issue_date))}</td>
        <td>${panel.escapeHtml(panel.formatDate(loan.due_date))}</td>
        <td>${panel.escapeHtml(panel.formatDate(loan.return_date))}</td>
        <td><span class="status-pill status-${status}">${panel.escapeHtml(status)}</span></td>
        <td>${action}</td>
      </tr>`;
    }).join('');
  }

  async function loadLoans() {
    rows.innerHTML = '<tr><td colspan="8"><div class="table-state"><span class="loading-indicator"></span>Loading loans…</div></td></tr>';
    try {
      const params = new URLSearchParams({
        page: String(state.page),
        limit: String(pageSize),
        search: state.search,
        status: state.status
      });
      const response = await panel.request(`/admin/loans?${params.toString()}`);
      renderLoans(response.data);
      count.textContent = `${response.pagination.total} loan${response.pagination.total === 1 ? '' : 's'} found`;
      pagination.innerHTML = panel.paginationMarkup(
        response.pagination.page,
        response.pagination.totalPages
      );
    } catch (error) {
      rows.innerHTML = `<tr><td colspan="8"><div class="table-state is-error">${panel.escapeHtml(error.message)}</div></td></tr>`;
      count.textContent = 'Could not load loans';
      pagination.innerHTML = '';
    }
  }

  async function openIssueDialog() {
    showIssueError('');
    const submit = document.getElementById('confirm-issue');
    submit.disabled = true;
    try {
      const response = await panel.request('/admin/loan-options');
      const memberSelect = document.getElementById('issue-member');
      const copySelect = document.getElementById('issue-copy');
      memberSelect.innerHTML = response.data.members.length
        ? response.data.members.map((member) => `
            <option value="${member.user_id}">${panel.escapeHtml(member.full_name)} — ${panel.escapeHtml(member.email)}</option>`
          ).join('')
        : '<option value="">No active members found</option>';
      copySelect.innerHTML = response.data.available_copies.length
        ? response.data.available_copies.map((copy) => `
            <option value="${copy.copy_id}">${panel.escapeHtml(copy.title)} — ${panel.escapeHtml(copy.accession_number)}</option>`
          ).join('')
        : '<option value="">No available copies found</option>';
      submit.disabled = response.data.members.length === 0 || response.data.available_copies.length === 0;
      dialog.showModal();
    } catch (error) {
      panel.showToast(error.message || 'Issue form options could not be loaded.', 'error');
    }
  }

  async function issueBook(event) {
    event.preventDefault();
    showIssueError('');
    const submit = document.getElementById('confirm-issue');
    submit.disabled = true;
    try {
      await panel.request('/admin/loans', 'POST', {
        member_id: Number(document.getElementById('issue-member').value),
        copy_id: Number(document.getElementById('issue-copy').value)
      });
      dialog.close();
      panel.showToast('Book issued. The database applied the 14-day loan period.', 'success');
      await loadLoans();
    } catch (error) {
      showIssueError(error.message || 'The book could not be issued.');
    } finally {
      submit.disabled = false;
    }
  }

  document.getElementById('issue-book').addEventListener('click', openIssueDialog);
  form.addEventListener('submit', issueBook);
  rows.addEventListener('click', async function (event) {
    const button = event.target.closest('button[data-return]');
    if (!button || !window.confirm('Record the return for this loan? The database trigger will update copy status and any fine.')) {
      return;
    }
    button.disabled = true;
    try {
      await panel.request(`/admin/loans/${button.dataset.return}/return`, 'POST', {});
      panel.showToast('Book returned. Database triggers handled the copy status and any fine.', 'success');
      await loadLoans();
    } catch (error) {
      button.disabled = false;
      panel.showToast(error.message || 'The book could not be returned.', 'error');
    }
  });
  document.getElementById('loan-search').addEventListener('input', function (event) {
    window.clearTimeout(loadLoans.searchTimer);
    loadLoans.searchTimer = window.setTimeout(function () {
      state.search = event.target.value.trim();
      state.page = 1;
      loadLoans();
    }, 250);
  });
  document.getElementById('loan-status-filter').addEventListener('change', function (event) {
    state.status = event.target.value;
    state.page = 1;
    loadLoans();
  });
  document.getElementById('clear-loan-filters').addEventListener('click', function () {
    document.getElementById('loan-search').value = '';
    document.getElementById('loan-status-filter').value = '';
    state.search = '';
    state.status = '';
    state.page = 1;
    loadLoans();
  });
  pagination.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled) {
      return;
    }
    state.page = Number(button.dataset.page);
    loadLoans();
  });
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', function () {
      document.getElementById(button.dataset.close).close();
    });
  });

  window.AdminPanel.ready.then(function (user) {
    if (user) {
      loadLoans();
    }
  });
})();
