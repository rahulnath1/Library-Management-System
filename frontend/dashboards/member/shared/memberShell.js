(function () {
  'use strict';

  const auth = window.LibraryAuth;
  const memberBaseUrl = new URL('../', document.currentScript.src);
  const pageName = document.body.dataset.memberPage;
  const pageLabels = Object.freeze({
    dashboard: 'Dashboard',
    books: 'Browse books',
    loans: 'My loans',
    fines: 'My fines'
  });
  const navItems = [
    { key: 'dashboard', label: 'Dashboard', path: 'index.html', icon: '▦' },
    { key: 'books', label: 'Browse books', path: 'books/index.html', icon: '▤' },
    { key: 'loans', label: 'My loans', path: 'loans/index.html', icon: '▧' },
    { key: 'fines', label: 'My fines', path: 'fines/index.html', icon: '＄' }
  ];

  const accessState = document.getElementById('access-state');
  const memberLayout = document.getElementById('member-layout');
  const accessTitle = document.getElementById('access-title');
  const accessMessage = document.getElementById('access-message');
  const accessRetry = document.getElementById('access-retry');
  const accessLogout = document.getElementById('access-logout');

  function showToast(message, kind) {
    const toast = document.getElementById('member-toast');
    toast.textContent = message;
    toast.dataset.kind = kind || 'info';
    toast.hidden = false;
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(function () {
      toast.hidden = true;
    }, 3500);
  }

  function escapeHtml(value) {
    const element = document.createElement('span');
    element.textContent = value === null || value === undefined ? '' : String(value);
    return element.innerHTML;
  }

  function formatDate(value) {
    if (!value) {
      return '—';
    }
    const dateString = String(value).replace(' ', 'T');
    const date = new Date(dateString.length === 10 ? `${dateString}T00:00:00` : dateString);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
  }

  function formatMoney(value) {
    const amount = Number(value);
    return Number.isFinite(amount)
      ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount)
      : '—';
  }

  function paginationMarkup(currentPage, totalPages) {
    const page = Math.max(1, Number(currentPage) || 1);
    const pages = Math.max(1, Number(totalPages) || 1);
    return `<button type="button" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Previous</button>
      <span>Page ${page} of ${pages}</span>
      <button type="button" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''}>Next</button>`;
  }

  function renderShell(user) {
    const fullName = typeof user.full_name === 'string' && user.full_name.trim()
      ? user.full_name.trim()
      : 'Library member';
    const initial = Array.from(fullName)[0].toLocaleUpperCase();
    const nav = navItems.map((item) => {
      const current = item.key === pageName ? ' aria-current="page"' : '';
      return `<a class="admin-nav-link" href="${new URL(item.path, memberBaseUrl).href}"${current}>
        <span class="admin-nav-icon" aria-hidden="true">${item.icon}</span>
        <span>${item.label}</span>
      </a>`;
    }).join('');

    document.getElementById('member-sidebar').innerHTML = `
      <a class="admin-brand" href="${new URL('index.html', memberBaseUrl).href}">
        <span class="admin-brand-mark" aria-hidden="true">⌑</span>
        <span class="admin-brand-copy"><strong>Campus Library</strong><span>Member portal</span></span>
      </a>
      <div class="admin-sidebar-label">My library</div>
      <nav class="admin-navigation" aria-label="Member sections">${nav}</nav>
      <div class="admin-sidebar-bottom">
        <div class="admin-account">
          <span class="admin-avatar" aria-hidden="true">${escapeHtml(initial)}</span>
          <span class="admin-account-copy"><strong>${escapeHtml(fullName)}</strong><span>Member</span></span>
        </div>
        <button class="admin-logout" id="member-logout" type="button">↪ &nbsp; Sign out</button>
      </div>`;
    document.getElementById('member-header').innerHTML = `
      <div class="admin-breadcrumb"><span>My library</span><span>/</span><strong>${escapeHtml(pageLabels[pageName] || 'Dashboard')}</strong></div>
      <div class="admin-user-label"><span>${escapeHtml(fullName)}</span><span class="admin-avatar" aria-hidden="true">${escapeHtml(initial)}</span></div>`;

    document.getElementById('member-logout').addEventListener('click', auth.logout);
    accessState.hidden = true;
    memberLayout.hidden = false;
  }

  async function initialize() {
    accessTitle.textContent = 'Verifying your account';
    accessMessage.textContent = 'Please wait while we confirm your member access.';
    accessRetry.hidden = true;
    try {
      const user = await auth.getCurrentUser();
      if (user.role !== 'member') {
        accessTitle.textContent = 'Member access required';
        accessMessage.textContent = 'This section is only available to member accounts.';
        accessLogout.hidden = false;
        accessState.hidden = false;
        return null;
      }

      renderShell(user);
      return user;
    } catch (error) {
      if (error.status !== 401) {
        accessTitle.textContent = 'Could not verify your account';
        accessMessage.textContent = error.message || 'Check your connection and try again.';
        accessRetry.hidden = false;
        accessState.hidden = false;
      }
      return null;
    }
  }

  accessRetry.addEventListener('click', function () {
    window.location.reload();
  });
  accessLogout.addEventListener('click', auth.logout);

  window.MemberPanel = Object.freeze({
    escapeHtml,
    formatDate,
    formatMoney,
    paginationMarkup,
    ready: initialize(),
    request: function (path, method, body) {
      return auth.apiRequest(path, { method: method || 'GET', body });
    },
    showToast
  });
})();
