(function () {
  'use strict';

  const panel = window.AdminPanel;
  const pageSize = 10;
  const state = { page: 1, search: '', role: '', currentUser: null };
  const rows = document.getElementById('user-rows');
  const count = document.getElementById('user-count');
  const pagination = document.getElementById('user-pagination');
  const dialog = document.getElementById('user-dialog');
  const detailsDialog = document.getElementById('user-details-dialog');
  const form = document.getElementById('user-form');

  function showError(message) {
    const error = document.getElementById('user-form-error');
    error.textContent = message || '';
    error.hidden = !message;
  }

  async function loadUsers() {
    rows.innerHTML = '<tr><td colspan="6"><div class="table-state"><span class="loading-indicator"></span>Loading users…</div></td></tr>';
    try {
      const params = new URLSearchParams({
        page: String(state.page),
        limit: String(pageSize),
        search: state.search,
        role: state.role
      });
      const response = await panel.request(`/admin/users?${params.toString()}`);
      renderUsers(response.data);
      count.textContent = `${response.pagination.total} user${response.pagination.total === 1 ? '' : 's'} found`;
      pagination.innerHTML = panel.paginationMarkup(
        response.pagination.page,
        response.pagination.totalPages
      );
    } catch (error) {
      rows.innerHTML = `<tr><td colspan="6"><div class="table-state is-error">${panel.escapeHtml(error.message)}</div></td></tr>`;
      count.textContent = 'Could not load users';
      pagination.innerHTML = '';
    }
  }

  function renderUsers(users) {
    if (users.length === 0) {
      rows.innerHTML = '<tr><td colspan="6"><div class="table-state">No users match your search.</div></td></tr>';
      return;
    }
    rows.innerHTML = users.map((user) => `
      <tr>
        <td class="primary-cell">${panel.escapeHtml(user.full_name)}</td>
        <td>${panel.escapeHtml(user.email)}</td>
        <td><span class="status-pill status-${panel.escapeHtml(user.role)}">${panel.escapeHtml(user.role)}</span></td>
        <td>${panel.escapeHtml(user.member_type || '—')}</td>
        <td><span class="status-pill ${user.is_active ? 'status-available' : 'status-cancelled'}">${user.is_active ? 'Active' : 'Inactive'}</span></td>
        <td><div class="table-actions">
          <button class="button button-secondary" type="button" data-action="view" data-id="${user.user_id}">View</button>
          <button class="button button-secondary" type="button" data-action="edit" data-id="${user.user_id}">Edit</button>
          <button class="button button-danger" type="button" data-action="delete" data-id="${user.user_id}">Delete</button>
        </div></td>
      </tr>`).join('');
  }

  function toggleMemberType(role) {
    const typeField = document.getElementById('member-type-field');
    const memberType = document.getElementById('user-member-type');
    typeField.hidden = role !== 'member' || document.getElementById('user-dialog').dataset.editing === 'true';
    if (document.getElementById('user-dialog').dataset.editing === 'true') {
      typeField.hidden = role !== 'member';
    }
    memberType.required = role === 'member';
    if (role !== 'member') {
      memberType.value = 'student';
    }
  }

  function openUserForm(user) {
    form.reset();
    showError('');
    const editing = Boolean(user);
    state.currentUser = user || null;
    dialog.dataset.editing = String(editing);
    dialog.dataset.userId = editing ? String(user.user_id) : '';
    document.getElementById('user-dialog-title').textContent = editing ? 'Edit user' : 'Add a user';
    document.getElementById('save-user').textContent = editing ? 'Save changes' : 'Create account';
    document.getElementById('user-name').value = editing ? user.full_name : '';
    document.getElementById('user-email').value = editing ? user.email : '';
    document.getElementById('user-phone').value = editing && user.phone ? user.phone : '';
    document.getElementById('user-role').value = editing ? user.role : 'member';
    document.getElementById('user-member-type').value = editing && user.member_type
      ? user.member_type
      : 'student';
    document.getElementById('user-role-field').hidden = editing;
    document.getElementById('role-readonly-field').hidden = !editing;
    document.getElementById('user-role-readonly').value = editing ? user.role : '';
    document.getElementById('user-password-field').hidden = editing;
    document.getElementById('user-password').required = !editing;
    document.getElementById('user-member-type').disabled = editing && user.role !== 'member';
    toggleMemberType(editing ? user.role : document.getElementById('user-role').value);
    dialog.showModal();
  }

  async function showUserDetails(userId) {
    try {
      const response = await panel.request(`/admin/users/${userId}`);
      const user = response.data;
      state.currentUser = user;
      document.getElementById('user-details').innerHTML = `
        <div class="detail-grid">
          <div class="detail-item"><span>Name</span><strong>${panel.escapeHtml(user.full_name)}</strong></div>
          <div class="detail-item"><span>Email</span><strong>${panel.escapeHtml(user.email)}</strong></div>
          <div class="detail-item"><span>Phone</span><strong>${panel.escapeHtml(user.phone || 'Not recorded')}</strong></div>
          <div class="detail-item"><span>Role</span><strong>${panel.escapeHtml(user.role)}</strong></div>
          <div class="detail-item"><span>Member type</span><strong>${panel.escapeHtml(user.member_type || 'Not applicable')}</strong></div>
          <div class="detail-item"><span>Status</span><strong>${user.is_active ? 'Active' : 'Inactive'}</strong></div>
          <div class="detail-item"><span>Created</span><strong>${panel.escapeHtml(panel.formatDate(user.created_at, true))}</strong></div>
        </div>`;
      detailsDialog.showModal();
    } catch (error) {
      panel.showToast(error.message || 'User details could not be loaded.', 'error');
    }
  }

  async function saveUser(event) {
    event.preventDefault();
    showError('');
    const editing = dialog.dataset.editing === 'true';
    const role = document.getElementById('user-role').value;
    const body = {
      full_name: document.getElementById('user-name').value,
      email: document.getElementById('user-email').value,
      phone: document.getElementById('user-phone').value || null
    };
    if (editing) {
      if (state.currentUser && state.currentUser.user_id === Number(dialog.dataset.userId)) {
        body.member_type = state.currentUser.role === 'member'
          ? document.getElementById('user-member-type').value
          : null;
      }
    } else {
      body.role = role;
      body.member_type = role === 'member'
        ? document.getElementById('user-member-type').value
        : null;
      body.password = document.getElementById('user-password').value;
    }

    const submit = document.getElementById('save-user');
    submit.disabled = true;
    try {
      await panel.request(
        editing ? `/admin/users/${dialog.dataset.userId}` : '/admin/users',
        editing ? 'PUT' : 'POST',
        body
      );
      dialog.close();
      panel.showToast(editing ? 'User details updated.' : 'User account created.', 'success');
      await loadUsers();
    } catch (error) {
      showError(error.message || 'The user could not be saved.');
    } finally {
      submit.disabled = false;
    }
  }

  document.getElementById('add-user').addEventListener('click', function () {
    openUserForm(null);
  });
  document.getElementById('user-role').addEventListener('change', function (event) {
    toggleMemberType(event.target.value);
  });
  form.addEventListener('submit', saveUser);
  document.getElementById('edit-detail-user').addEventListener('click', function () {
    if (!state.currentUser) {
      return;
    }
    detailsDialog.close();
    openUserForm(state.currentUser);
  });

  document.getElementById('user-search').addEventListener('input', function (event) {
    window.clearTimeout(loadUsers.searchTimer);
    loadUsers.searchTimer = window.setTimeout(function () {
      state.search = event.target.value.trim();
      state.page = 1;
      loadUsers();
    }, 250);
  });
  document.getElementById('user-role-filter').addEventListener('change', function (event) {
    state.role = event.target.value;
    state.page = 1;
    loadUsers();
  });
  document.getElementById('clear-user-filters').addEventListener('click', function () {
    document.getElementById('user-search').value = '';
    document.getElementById('user-role-filter').value = '';
    state.search = '';
    state.role = '';
    state.page = 1;
    loadUsers();
  });
  pagination.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled) {
      return;
    }
    state.page = Number(button.dataset.page);
    loadUsers();
  });
  rows.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-action]');
    if (!button) {
      return;
    }
    if (button.dataset.action === 'view') {
      showUserDetails(button.dataset.id);
    } else if (button.dataset.action === 'edit') {
      panel.request(`/admin/users/${button.dataset.id}`)
        .then((response) => openUserForm(response.data))
        .catch((error) => panel.showToast(error.message || 'User details could not be loaded.', 'error'));
    } else if (button.dataset.action === 'delete') {
      if (!window.confirm('Delete this account? Accounts with loan or reservation history cannot be deleted.')) {
        return;
      }
      button.disabled = true;
      panel.request(`/admin/users/${button.dataset.id}`, 'DELETE')
        .then(async function () {
          panel.showToast('User account deleted.', 'success');
          await loadUsers();
        })
        .catch(function (error) {
          button.disabled = false;
          panel.showToast(error.message || 'The user could not be deleted.', 'error');
        });
    }
  });
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', function () {
      document.getElementById(button.dataset.close).close();
    });
  });

  window.AdminPanel.ready.then(function (user) {
    if (user) {
      loadUsers();
    }
  });
})();
