(function () {
  'use strict';

  const panel = window.MemberPanel;
  const pageSize = 10;
  const bookSearch = document.getElementById('book-search');
  const copySearch = document.getElementById('copy-search');
  let bookPage = 1;
  let copyPage = 1;
  let reservationPage = 1;

  function queryString(search, page) {
    return new URLSearchParams({
      search: search.trim(),
      page: String(page),
      limit: String(pageSize)
    }).toString();
  }

  async function loadBooks() {
    const count = document.getElementById('book-count');
    count.textContent = 'Loading books…';
    try {
      const result = await panel.request(`/member/books?${queryString(bookSearch.value, bookPage)}`);
      const body = document.getElementById('book-rows');
      if (!result.data.length) {
        body.innerHTML = '<tr><td colspan="7" class="member-empty">No books match your search.</td></tr>';
      } else {
        body.innerHTML = result.data.map(function (book) {
          const canReserve = Number(book.available_copies) === 0;
          return `<tr>
            <td class="primary-cell">${panel.escapeHtml(book.title)}</td>
            <td>${panel.escapeHtml(book.isbn || '—')}</td>
            <td>${panel.escapeHtml(book.author_names || '—')}</td>
            <td>${panel.escapeHtml(book.category_name || '—')}</td>
            <td>${Number(book.total_copies) || 0}</td>
            <td>${Number(book.available_copies) || 0}</td>
            <td>${canReserve
              ? `<button class="button button-secondary button-small" type="button" data-reserve="${Number(book.book_id)}">Reserve</button>`
              : '<span class="member-status">Available</span>'}</td>
          </tr>`;
        }).join('');
        body.querySelectorAll('[data-reserve]').forEach(function (button) {
          button.addEventListener('click', async function () {
            button.disabled = true;
            try {
              await panel.request('/member/reservations', 'POST', { book_id: button.dataset.reserve });
              panel.showToast('Reservation placed.', 'success');
              await loadReservations();
            } catch (error) {
              panel.showToast(error.message, 'error');
              button.disabled = false;
            }
          });
        });
      }
      count.textContent = `${result.pagination.total} book${result.pagination.total === 1 ? '' : 's'}`;
      renderPagination('book-pagination', result.pagination, function (nextPage) {
        bookPage = nextPage;
        loadBooks();
      });
    } catch (error) {
      document.getElementById('book-rows').innerHTML =
        `<tr><td colspan="7" class="member-error">${panel.escapeHtml(error.message)}</td></tr>`;
      count.textContent = 'Could not load books';
    }
  }

  async function loadCopies() {
    const count = document.getElementById('copy-count');
    count.textContent = 'Loading available copies…';
    try {
      const result = await panel.request(`/member/copies/available?${queryString(copySearch.value, copyPage)}`);
      const body = document.getElementById('copy-rows');
      if (!result.data.length) {
        body.innerHTML = '<tr><td colspan="4" class="member-empty">No available physical copies found.</td></tr>';
      } else {
        body.innerHTML = result.data.map(function (copy) {
          return `<tr>
            <td class="primary-cell">${panel.escapeHtml(copy.title)}</td>
            <td>${panel.escapeHtml(copy.isbn || '—')}</td>
            <td>${panel.escapeHtml(copy.accession_number)}</td>
            <td><span class="member-status">Available</span></td>
          </tr>`;
        }).join('');
      }
      count.textContent = `${result.pagination.total} available cop${result.pagination.total === 1 ? 'y' : 'ies'}`;
      renderPagination('copy-pagination', result.pagination, function (nextPage) {
        copyPage = nextPage;
        loadCopies();
      });
    } catch (error) {
      document.getElementById('copy-rows').innerHTML =
        `<tr><td colspan="4" class="member-error">${panel.escapeHtml(error.message)}</td></tr>`;
      count.textContent = 'Could not load available copies';
    }
  }

  async function loadReservations() {
    const count = document.getElementById('reservation-count');
    count.textContent = 'Loading reservations…';
    try {
      const result = await panel.request(`/member/reservations?page=${reservationPage}&limit=${pageSize}`);
      const body = document.getElementById('reservation-rows');
      if (!result.data.length) {
        body.innerHTML = '<tr><td colspan="4" class="member-empty">You have no reservations yet.</td></tr>';
      } else {
        body.innerHTML = result.data.map(function (reservation) {
          return `<tr>
            <td class="primary-cell">${panel.escapeHtml(reservation.book_title)}</td>
            <td>${panel.escapeHtml(reservation.isbn || '—')}</td>
            <td>${panel.formatDate(reservation.reservation_date)}</td>
            <td><span class="member-status ${panel.escapeHtml(reservation.status)}">${panel.escapeHtml(reservation.status)}</span></td>
          </tr>`;
        }).join('');
      }
      count.textContent = `${result.pagination.total} reservation${result.pagination.total === 1 ? '' : 's'}`;
      renderPagination('reservation-pagination', result.pagination, function (nextPage) {
        reservationPage = nextPage;
        loadReservations();
      });
    } catch (error) {
      document.getElementById('reservation-rows').innerHTML =
        `<tr><td colspan="4" class="member-error">${panel.escapeHtml(error.message)}</td></tr>`;
      count.textContent = 'Could not load reservations';
    }
  }

  function renderPagination(id, pagination, onPage) {
    const controls = document.getElementById(id);
    controls.innerHTML = panel.paginationMarkup(pagination.page, pagination.totalPages);
    controls.querySelectorAll('[data-page]').forEach(function (button) {
      button.addEventListener('click', function () {
        onPage(Number(button.dataset.page));
      });
    });
  }

  function debounce(callback) {
    let timer;
    return function () {
      window.clearTimeout(timer);
      timer = window.setTimeout(callback, 250);
    };
  }

  document.getElementById('clear-book-search').addEventListener('click', function () {
    bookSearch.value = '';
    bookPage = 1;
    loadBooks();
  });
  document.getElementById('clear-copy-search').addEventListener('click', function () {
    copySearch.value = '';
    copyPage = 1;
    loadCopies();
  });
  bookSearch.addEventListener('input', debounce(function () {
    bookPage = 1;
    loadBooks();
  }));
  copySearch.addEventListener('input', debounce(function () {
    copyPage = 1;
    loadCopies();
  }));

  panel.ready.then(function (user) {
    if (user) {
      loadBooks();
      loadCopies();
      loadReservations();
    }
  });
})();
