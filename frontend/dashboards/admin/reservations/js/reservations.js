(function () {
  'use strict';

  const panel = window.AdminPanel;
  const pageSize = 10;
  const state = { page: 1, search: '', status: '' };
  const rows = document.getElementById('reservation-rows');
  const count = document.getElementById('reservation-count');
  const pagination = document.getElementById('reservation-pagination');

  function renderReservations(reservations) {
    if (reservations.length === 0) {
      rows.innerHTML = '<tr><td colspan="5"><div class="table-state">No reservations match your filters.</div></td></tr>';
      return;
    }
    rows.innerHTML = reservations.map((reservation) => {
      const actions = reservation.status === 'pending'
        ? `<button class="button button-secondary" type="button" data-status="fulfilled" data-id="${reservation.reservation_id}">Fulfil</button>
           <button class="button button-danger" type="button" data-status="cancelled" data-id="${reservation.reservation_id}">Cancel</button>`
        : '<span class="form-hint">No further changes</span>';
      return `<tr>
        <td class="primary-cell">${panel.escapeHtml(reservation.member_name)}<br><span class="form-hint">${panel.escapeHtml(reservation.member_email)}</span></td>
        <td>${panel.escapeHtml(reservation.book_title)}</td>
        <td>${panel.escapeHtml(panel.formatDate(reservation.reservation_date, true))}</td>
        <td><span class="status-pill status-${panel.escapeHtml(reservation.status)}">${panel.escapeHtml(reservation.status)}</span></td>
        <td><div class="table-actions">${actions}</div></td>
      </tr>`;
    }).join('');
  }

  async function loadReservations() {
    rows.innerHTML = '<tr><td colspan="5"><div class="table-state"><span class="loading-indicator"></span>Loading reservations…</div></td></tr>';
    try {
      const params = new URLSearchParams({
        page: String(state.page),
        limit: String(pageSize),
        search: state.search,
        status: state.status
      });
      const response = await panel.request(`/admin/reservations?${params.toString()}`);
      renderReservations(response.data);
      count.textContent = `${response.pagination.total} reservation${response.pagination.total === 1 ? '' : 's'} found`;
      pagination.innerHTML = panel.paginationMarkup(
        response.pagination.page,
        response.pagination.totalPages
      );
    } catch (error) {
      rows.innerHTML = `<tr><td colspan="5"><div class="table-state is-error">${panel.escapeHtml(error.message)}</div></td></tr>`;
      count.textContent = 'Could not load reservations';
      pagination.innerHTML = '';
    }
  }

  rows.addEventListener('click', async function (event) {
    const button = event.target.closest('button[data-status]');
    if (!button) {
      return;
    }
    const status = button.dataset.status;
    const confirmation = status === 'fulfilled'
      ? 'Mark this request fulfilled? A matching active loan for this member and book is required.'
      : 'Cancel this pending reservation?';
    if (!window.confirm(confirmation)) {
      return;
    }

    button.disabled = true;
    try {
      await panel.request(
        `/admin/reservations/${button.dataset.id}/status`,
        'PUT',
        { status }
      );
      panel.showToast(`Reservation ${status}.`, 'success');
      await loadReservations();
    } catch (error) {
      button.disabled = false;
      panel.showToast(error.message || 'Reservation status could not be updated.', 'error');
    }
  });
  document.getElementById('reservation-search').addEventListener('input', function (event) {
    window.clearTimeout(loadReservations.searchTimer);
    loadReservations.searchTimer = window.setTimeout(function () {
      state.search = event.target.value.trim();
      state.page = 1;
      loadReservations();
    }, 250);
  });
  document.getElementById('reservation-status-filter').addEventListener('change', function (event) {
    state.status = event.target.value;
    state.page = 1;
    loadReservations();
  });
  document.getElementById('clear-reservation-filters').addEventListener('click', function () {
    document.getElementById('reservation-search').value = '';
    document.getElementById('reservation-status-filter').value = '';
    state.search = '';
    state.status = '';
    state.page = 1;
    loadReservations();
  });
  pagination.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled) {
      return;
    }
    state.page = Number(button.dataset.page);
    loadReservations();
  });

  window.AdminPanel.ready.then(function (user) {
    if (user) {
      loadReservations();
    }
  });
})();
