(function () {
  'use strict';

  const auth = window.LibraryAuth;
  const librarianBaseUrl = new URL('../', document.currentScript.src);
  const pageName = document.body.dataset.librarianPage;
  const pageLabels = Object.freeze({
    dashboard: 'Dashboard',
    books: 'Books',
    loans: 'Loans',
    members: 'Members'
  });
  const navItems = [
    { key: 'dashboard', label: 'Dashboard', path: 'index.html', icon: '▦' },
    { key: 'books', label: 'Books', path: 'books/index.html', icon: '▤' },
    { key: 'loans', label: 'Loans', path: 'loans/index.html', icon: '▧' },
    { key: 'members', label: 'Members', path: 'members/index.html', icon: '♙' }
  ];

  const accessState = document.getElementById('access-state');
  const librarianLayout = document.getElementById('librarian-layout');
  const accessTitle = document.getElementById('access-title');
  const accessMessage = document.getElementById('access-message');
  const accessRetry = document.getElementById('access-retry');
  const accessLogout = document.getElementById('access-logout');

  function showToast(message, kind) {
    const toast = document.getElementById('librarian-toast');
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
      : 'Librarian';
    const initial = Array.from(fullName)[0].toLocaleUpperCase();
    const nav = navItems.map((item) => {
      const current = item.key === pageName ? ' aria-current="page"' : '';
      return `<a class="admin-nav-link" href="${new URL(item.path, librarianBaseUrl).href}"${current}>
        <span class="admin-nav-icon" aria-hidden="true">${item.icon}</span>
        <span>${item.label}</span>
      </a>`;
    }).join('');

    document.getElementById('librarian-sidebar').innerHTML = `
      <a class="admin-brand" href="${new URL('index.html', librarianBaseUrl).href}">
        <span class="admin-brand-mark" aria-hidden="true">⌑</span>
        <span class="admin-brand-copy"><strong>Campus Library</strong><span>Management portal</span></span>
      </a>
      <div class="admin-sidebar-label">Librarian workspace</div>
      <nav class="admin-navigation" aria-label="Librarian sections">${nav}</nav>
      <div class="admin-sidebar-bottom">
        <div class="admin-account">
          <span class="admin-avatar" aria-hidden="true">${escapeHtml(initial)}</span>
          <span class="admin-account-copy"><strong>${escapeHtml(fullName)}</strong><span>Librarian</span></span>
        </div>
        <button class="admin-logout" id="librarian-logout" type="button">↪ &nbsp; Sign out</button>
      </div>`;
    document.getElementById('librarian-header').innerHTML = `
      <div class="admin-breadcrumb"><span>Workspace</span><span>/</span><strong>${escapeHtml(pageLabels[pageName] || 'Dashboard')}</strong></div>
      <div class="admin-user-label"><span>${escapeHtml(fullName)}</span><span class="admin-avatar" aria-hidden="true">${escapeHtml(initial)}</span></div>`;

    document.getElementById('librarian-logout').addEventListener('click', auth.logout);
    accessState.hidden = true;
    librarianLayout.hidden = false;
  }

  async function initialize() {
    accessTitle.textContent = 'Verifying your account';
    accessMessage.textContent = 'Please wait while we confirm your librarian access.';
    accessRetry.hidden = true;
    try {
      const user = await auth.getCurrentUser();
      if (user.role !== 'librarian') {
        accessTitle.textContent = 'Librarian access required';
        accessMessage.textContent = 'This section is only available to librarian accounts.';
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

  window.LibrarianPanel = Object.freeze({
    escapeHtml,
    formatDate,
    paginationMarkup,
    ready: initialize(),
    request: function (path, method, body) {
      return auth.apiRequest(path, { method: method || 'GET', body });
    },
    showToast
  });
})();
