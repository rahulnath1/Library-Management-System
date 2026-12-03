(function () {
  'use strict';

  const auth = window.LibraryAuth;
  const accessState = document.getElementById('access-state');
  const accessTitle = document.getElementById('access-title');
  const accessMessage = document.getElementById('access-message');
  const accessLogout = document.getElementById('access-logout');
  const accessRetry = document.getElementById('access-retry');
  const dashboardShell = document.getElementById('dashboard-shell');
  const statsGrid = document.querySelector('.stats-grid');
  const dashboardNotice = document.getElementById('dashboard-notice');
  const dashboardNoticeText = document.getElementById('dashboard-notice-text');
  const emptyNote = document.getElementById('empty-note');

  const STAT_FIELDS = Object.freeze({
    total_books: 'total-books',
    total_copies: 'total-copies',
    registered_users: 'registered-users',
    active_loans: 'active-loans',
    pending_reservations: 'pending-reservations',
    outstanding_fines: 'outstanding-fines'
  });

  function showAccessState(title, text, options) {
    const settings = options || {};
    accessTitle.textContent = title;
    accessMessage.textContent = text;
    accessLogout.hidden = !settings.showLogout;
    accessRetry.hidden = !settings.showRetry;
    accessState.hidden = false;
    dashboardShell.hidden = true;
  }

  function setStatsLoading(isLoading) {
    statsGrid.setAttribute('aria-busy', String(isLoading));
  }

  function showStatsError(error) {
    dashboardNoticeText.textContent = error.message || 'Dashboard statistics could not be loaded.';
    dashboardNotice.hidden = false;
    document.getElementById('retry-stats').hidden = error.status === 401;
  }

  function hideStatsError() {
    dashboardNotice.hidden = true;
    dashboardNoticeText.textContent = '';
  }

  function displayStats(stats, activity) {
    const values = {};
    Object.keys(STAT_FIELDS).forEach(function (key) {
      const value = Number(stats[key]);
      const valid = key === 'outstanding_fines'
        ? Number.isFinite(value) && value >= 0
        : Number.isSafeInteger(value) && value >= 0;
      if (!valid) {
        throw new Error('The server returned incomplete dashboard statistics.');
      }
      values[key] = value;
      document.getElementById(STAT_FIELDS[key]).textContent = key === 'outstanding_fines'
        ? new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(value)
        : new Intl.NumberFormat().format(value);
    });

    emptyNote.hidden = Object.values(values).some(function (value) {
      return value !== 0;
    });
    displayActivity(activity);
  }

  function displayActivity(activity) {
    const list = document.getElementById('activity-list');
    if (!Array.isArray(activity) || activity.length === 0) {
      list.innerHTML = '<p class="activity-state">No recent activity is recorded.</p>';
      return;
    }

    const labels = {
      loan_issued: 'Loan issued',
      loan_returned: 'Book returned',
      reservation: 'Reservation',
      fine: 'Fine recorded'
    };
    list.replaceChildren();
    activity.forEach(function (item) {
      const entry = document.createElement('article');
      entry.className = 'activity-item';
      const marker = document.createElement('span');
      marker.className = `activity-marker activity-${labels[item.activity_type] ? item.activity_type : 'reservation'}`;
      marker.setAttribute('aria-hidden', 'true');
      const detail = document.createElement('div');
      detail.className = 'activity-detail';
      const heading = document.createElement('strong');
      heading.textContent = labels[item.activity_type] || 'Library update';
      const description = document.createElement('span');
      description.textContent = item.description || '';
      const when = document.createElement('time');
      const date = item.activity_at ? new Date(String(item.activity_at).replace(' ', 'T')) : null;
      when.textContent = date && !Number.isNaN(date.getTime())
        ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
        : '';
      detail.append(heading, description);
      entry.append(marker, detail, when);
      list.append(entry);
    });
  }

  async function loadStats() {
    setStatsLoading(true);
    hideStatsError();
    try {
      const response = await auth.apiRequest('/admin/dashboard-stats');
      displayStats(response.stats || {}, response.recent_activity);
    } catch (error) {
      if (error.status !== 401) {
        showStatsError(error);
      }
    } finally {
      setStatsLoading(false);
    }
  }

  function setAdminIdentity(user) {
    const fullName = typeof user.full_name === 'string' && user.full_name.trim()
      ? user.full_name.trim()
      : 'Administrator';
    const initial = Array.from(fullName)[0].toLocaleUpperCase();

    document.getElementById('admin-name').textContent = fullName;
    document.getElementById('sidebar-name').textContent = fullName;
    document.getElementById('sidebar-avatar').textContent = initial;
    document.getElementById('topbar-avatar').textContent = initial;
    document.getElementById('today-date').textContent = new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(new Date());
  }

  async function initializeDashboard() {
    showAccessState('Verifying your account', 'Please wait while we confirm your admin access.');

    try {
      const user = await auth.getCurrentUser();
      if (user.role !== 'admin') {
        showAccessState(
          'Admin access required',
          'This dashboard is only available to administrator accounts.',
          { showLogout: true }
        );
        return;
      }

      setAdminIdentity(user);
      accessState.hidden = true;
      dashboardShell.hidden = false;
      await loadStats();
    } catch (error) {
      if (error.status === 401) {
        return;
      }
      showAccessState(
        'Could not verify your account',
        error.message || 'Check your connection and try again.',
        { showRetry: true }
      );
    }
  }

  document.getElementById('logout-button').addEventListener('click', function () {
    auth.logout();
  });
  accessLogout.addEventListener('click', function () {
    auth.logout();
  });
  accessRetry.addEventListener('click', initializeDashboard);
  document.getElementById('retry-stats').addEventListener('click', loadStats);

  initializeDashboard();
})();
