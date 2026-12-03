(function () {
  'use strict';

  const panel = window.LibrarianPanel;
  const pageSize = 10;
  const searchInput = document.getElementById('member-search');
  const dialog = document.getElementById('member-details-dialog');
  let page = 1;

  function detailMarkup(member) {
    const details = [
      ['Name', member.full_name],
      ['Email', member.email],
      ['Phone', member.phone],
      ['Member type', member.member_type],
      ['Account status', member.is_active ? 'Active' : 'Inactive'],
      ['Joined', panel.formatDate(member.created_at)]
    ];
    return `<div class="librarian-detail-grid">${details.map(function (item) {
      return `<div class="librarian-detail"><span>${panel.escapeHtml(item[0])}</span><strong>${panel.escapeHtml(item[1] || '—')}</strong></div>`;
    }).join('')}</div>`;
  }

  function renderMembers(rows) {
    const body = document.getElementById('member-rows');
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="6" class="librarian-empty">No members match this search.</td></tr>';
      return;
    }
    body.innerHTML = rows.map(function (member) {
      const active = Boolean(member.is_active);
      return `<tr>
        <td class="primary-cell">${panel.escapeHtml(member.full_name)}</td>
        <td>${panel.escapeHtml(member.email)}</td>
        <td>${panel.escapeHtml(member.phone || '—')}</td>
        <td>${panel.escapeHtml(member.member_type || '—')}</td>
        <td><span class="librarian-status${active ? '' : ' inactive'}">${active ? 'Active' : 'Inactive'}</span></td>
        <td><button class="button button-secondary button-small" type="button" data-member="${Number(member.user_id)}">View</button></td>
      </tr>`;
    }).join('');

    body.querySelectorAll('[data-member]').forEach(function (button) {
      button.addEventListener('click', async function () {
        button.disabled = true;
        try {
          const result = await panel.request(`/librarian/members/${button.dataset.member}`);
          document.getElementById('member-details').innerHTML = detailMarkup(result.data);
          dialog.showModal();
        } catch (error) {
          panel.showToast(error.message, 'error');
        } finally {
          button.disabled = false;
        }
      });
    });
  }

  async function loadMembers() {
    const count = document.getElementById('member-count');
    count.textContent = 'Loading members…';
    const params = new URLSearchParams({
      search: searchInput.value.trim(),
      page: String(page),
      limit: String(pageSize)
    });
    try {
      const result = await panel.request(`/librarian/members?${params.toString()}`);
      renderMembers(result.data);
      count.textContent = `${result.pagination.total} member${result.pagination.total === 1 ? '' : 's'}`;
      const controls = document.getElementById('member-pagination');
      controls.innerHTML = panel.paginationMarkup(result.pagination.page, result.pagination.totalPages);
      controls.querySelectorAll('[data-page]').forEach(function (button) {
        button.addEventListener('click', function () {
          page = Number(button.dataset.page);
          loadMembers();
        });
      });
    } catch (error) {
      document.getElementById('member-rows').innerHTML = `<tr><td colspan="6" class="librarian-error">${panel.escapeHtml(error.message)}</td></tr>`;
      count.textContent = 'Could not load members';
    }
  }

  document.getElementById('clear-member-search').addEventListener('click', function () {
    searchInput.value = '';
    page = 1;
    loadMembers();
  });
  searchInput.addEventListener('input', function () {
    window.clearTimeout(searchInput.searchTimer);
    searchInput.searchTimer = window.setTimeout(function () {
      page = 1;
      loadMembers();
    }, 250);
  });
  document.querySelectorAll('[data-close="member-details-dialog"]').forEach(function (button) {
    button.addEventListener('click', function () {
      dialog.close();
    });
  });

  panel.ready.then(function (user) {
    if (user) {
      loadMembers();
    }
  });
})();
