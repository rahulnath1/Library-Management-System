(function () {
  'use strict';

  const panel = window.LibrarianPanel;
  const pageSize = 10;
  const bookSearch = document.getElementById('book-search');
  const copySearch = document.getElementById('copy-search');
  let bookPage = 1;
  let copyPage = 1;

  function renderMessage(element, message, kind) {
    element.innerHTML = `<tr><td colspan="6" class="${kind || 'librarian-empty'}">${panel.escapeHtml(message)}</td></tr>`;
  }

  function renderBookRows(rows) {
    const body = document.getElementById('book-rows');
    if (!rows.length) {
      renderMessage(body, 'No books match this search.');
      return;
    }
    body.innerHTML = rows.map(function (book) {
      return `<tr>
        <td class="primary-cell">${panel.escapeHtml(book.title)}</td>
        <td>${panel.escapeHtml(book.isbn || '—')}</td>
        <td>${panel.escapeHtml(book.author_names || '—')}</td>
        <td>${panel.escapeHtml(book.category_name || '—')}</td>
        <td>${Number(book.total_copies) || 0}</td>
        <td>${Number(book.available_copies) || 0}</td>
      </tr>`;
    }).join('');
  }

  function renderCopyRows(rows) {
    const body = document.getElementById('copy-rows');
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="4" class="librarian-empty">No available physical copies found.</td></tr>';
      return;
    }
    body.innerHTML = rows.map(function (copy) {
      return `<tr>
        <td class="primary-cell">${panel.escapeHtml(copy.title)}</td>
        <td>${panel.escapeHtml(copy.isbn || '—')}</td>
        <td>${panel.escapeHtml(copy.accession_number)}</td>
        <td><span class="librarian-status">Available</span></td>
      </tr>`;
    }).join('');
  }

  function queryString(search, page) {
    const params = new URLSearchParams({ search: search.trim(), page: String(page), limit: String(pageSize) });
    return params.toString();
  }

  async function loadBooks() {
    const count = document.getElementById('book-count');
    count.textContent = 'Loading books…';
    try {
      const result = await panel.request(`/librarian/books?${queryString(bookSearch.value, bookPage)}`);
      renderBookRows(result.data);
      count.textContent = `${result.pagination.total} book${result.pagination.total === 1 ? '' : 's'}`;
      const controls = document.getElementById('book-pagination');
      controls.innerHTML = panel.paginationMarkup(result.pagination.page, result.pagination.totalPages);
      controls.querySelectorAll('[data-page]').forEach(function (button) {
        button.addEventListener('click', function () {
          bookPage = Number(button.dataset.page);
          loadBooks();
        });
      });
    } catch (error) {
      renderMessage(document.getElementById('book-rows'), error.message, 'librarian-error');
      count.textContent = 'Could not load books';
    }
  }

  async function loadCopies() {
    const count = document.getElementById('copy-count');
    count.textContent = 'Loading available copies…';
    try {
      const result = await panel.request(`/librarian/copies/available?${queryString(copySearch.value, copyPage)}`);
      renderCopyRows(result.data);
      count.textContent = `${result.pagination.total} available cop${result.pagination.total === 1 ? 'y' : 'ies'}`;
      const controls = document.getElementById('copy-pagination');
      controls.innerHTML = panel.paginationMarkup(result.pagination.page, result.pagination.totalPages);
      controls.querySelectorAll('[data-page]').forEach(function (button) {
        button.addEventListener('click', function () {
          copyPage = Number(button.dataset.page);
          loadCopies();
        });
      });
    } catch (error) {
      document.getElementById('copy-rows').innerHTML = `<tr><td colspan="4" class="librarian-error">${panel.escapeHtml(error.message)}</td></tr>`;
      count.textContent = 'Could not load available copies';
    }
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
    }
  });
})();
