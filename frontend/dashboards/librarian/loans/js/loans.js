(function () {
  'use strict';

  const panel = window.LibrarianPanel;
  const pageSize = 10;
  const searchInput = document.getElementById('loan-search');
  const statusFilter = document.getElementById('loan-status-filter');
  const issueDialog = document.getElementById('issue-dialog');
  const issueForm = document.getElementById('issue-form');
  let page = 1;

  function renderEmpty(message, kind) {
    document.getElementById('loan-rows').innerHTML =
      `<tr><td colspan="7" class="${kind || 'librarian-empty'}">${panel.escapeHtml(message)}</td></tr>`;
  }

  function renderLoans(rows) {
    const body = document.getElementById('loan-rows');
    if (!rows.length) {
      renderEmpty('No loans match this filter.');
      return;
    }
    body.innerHTML = rows.map(function (loan) {
      const overdue = loan.loan_status === 'overdue';
      const status = overdue ? 'overdue' : 'active';
      return `<tr${overdue ? ' class="loan-row-overdue"' : ''}>
        <td class="primary-cell">${panel.escapeHtml(loan.member_name)}</td>
        <td>${panel.escapeHtml(loan.book_title)}</td>
        <td>${panel.escapeHtml(loan.accession_number)}</td>
        <td>${panel.formatDate(loan.issue_date)}</td>
        <td>${panel.formatDate(loan.due_date)}</td>
        <td><span class="librarian-status ${status}">${status}</span></td>
        <td><button class="button button-secondary button-small" type="button" data-return="${Number(loan.loan_id)}">Return</button></td>
      </tr>`;
    }).join('');

    body.querySelectorAll('[data-return]').forEach(function (button) {
      button.addEventListener('click', async function () {
        if (!window.confirm('Confirm that this physical copy has been returned?')) {
          return;
        }
        button.disabled = true;
        try {
          await panel.request(`/librarian/loans/${button.dataset.return}/return`, 'POST');
          panel.showToast('Book returned successfully.', 'success');
          await loadLoans();
        } catch (error) {
          panel.showToast(error.message, 'error');
          button.disabled = false;
        }
      });
    });
  }

  async function loadLoans() {
    const count = document.getElementById('loan-count');
    count.textContent = 'Loading loans…';
    const params = new URLSearchParams({
      search: searchInput.value.trim(),
      status: statusFilter.value,
      page: String(page),
      limit: String(pageSize)
    });
    try {
      const result = await panel.request(`/librarian/loans?${params.toString()}`);
      renderLoans(result.data);
      count.textContent = `${result.pagination.total} ${statusFilter.value} loan${result.pagination.total === 1 ? '' : 's'}`;
      const controls = document.getElementById('loan-pagination');
      controls.innerHTML = panel.paginationMarkup(result.pagination.page, result.pagination.totalPages);
      controls.querySelectorAll('[data-page]').forEach(function (button) {
        button.addEventListener('click', function () {
          page = Number(button.dataset.page);
          loadLoans();
        });
      });
    } catch (error) {
      renderEmpty(error.message, 'librarian-error');
      count.textContent = 'Could not load loans';
    }
  }

  async function loadOptions() {
    const memberSelect = document.getElementById('issue-member');
    const copySelect = document.getElementById('issue-copy');
    const button = document.getElementById('confirm-issue');
    button.disabled = true;
    memberSelect.innerHTML = '<option value="">Loading members…</option>';
    copySelect.innerHTML = '<option value="">Loading copies…</option>';
    try {
      const response = await panel.request('/librarian/loan-options');
      const members = response.data.members;
      const copies = response.data.available_copies;
      memberSelect.innerHTML = members.length
        ? `<option value="">Choose a member</option>${members.map(function (member) {
          return `<option value="${Number(member.user_id)}">${panel.escapeHtml(member.full_name)} — ${panel.escapeHtml(member.member_type || 'member')}</option>`;
        }).join('')}`
        : '<option value="">No active members</option>';
      copySelect.innerHTML = copies.length
        ? `<option value="">Choose a copy</option>${copies.map(function (copy) {
          return `<option value="${Number(copy.copy_id)}">${panel.escapeHtml(copy.title)} — ${panel.escapeHtml(copy.accession_number)}</option>`;
        }).join('')}`
        : '<option value="">No available copies</option>';
      button.disabled = !members.length || !copies.length;
    } catch (error) {
      memberSelect.innerHTML = '<option value="">Could not load members</option>';
      copySelect.innerHTML = '<option value="">Could not load copies</option>';
      document.getElementById('issue-error').textContent = error.message;
      document.getElementById('issue-error').hidden = false;
    }
  }

  document.getElementById('issue-book').addEventListener('click', async function () {
    document.getElementById('issue-error').hidden = true;
    await loadOptions();
    issueDialog.showModal();
  });

  issueForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    const submit = document.getElementById('confirm-issue');
    const errorElement = document.getElementById('issue-error');
    errorElement.hidden = true;
    submit.disabled = true;
    try {
      await panel.request('/librarian/loans', 'POST', {
        member_id: document.getElementById('issue-member').value,
        copy_id: document.getElementById('issue-copy').value
      });
      issueDialog.close();
      issueForm.reset();
      panel.showToast('Book issued successfully.', 'success');
      page = 1;
      await loadLoans();
    } catch (error) {
      errorElement.textContent = error.message;
      errorElement.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });

  document.querySelectorAll('[data-close="issue-dialog"]').forEach(function (button) {
    button.addEventListener('click', function () {
      issueDialog.close();
    });
  });
  document.getElementById('clear-loan-filters').addEventListener('click', function () {
    searchInput.value = '';
    statusFilter.value = 'active';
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
