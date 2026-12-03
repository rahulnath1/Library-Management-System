(function () {
  'use strict';

  const panel = window.AdminPanel;
  const pageSize = 10;
  const state = {
    page: 1,
    search: '',
    categoryId: '',
    categories: [],
    authors: [],
    currentBook: null,
    currentCopies: []
  };
  const rows = document.getElementById('book-rows');
  const count = document.getElementById('book-count');
  const pagination = document.getElementById('book-pagination');
  const bookDialog = document.getElementById('book-dialog');
  const detailsDialog = document.getElementById('book-details-dialog');
  const bookForm = document.getElementById('book-form');

  function showFormError(targetId, message) {
    const target = document.getElementById(targetId);
    target.textContent = message;
    target.hidden = !message;
  }

  function statusPill(status) {
    const allowed = ['available', 'issued', 'maintenance'];
    const value = allowed.includes(status) ? status : 'maintenance';
    return `<span class="status-pill status-${value}">${panel.escapeHtml(value)}</span>`;
  }

  async function loadOptions() {
    const response = await panel.request('/admin/book-options');
    state.categories = response.data.categories;
    state.authors = response.data.authors;
    const categoryOptions = state.categories.map((category) =>
      `<option value="${category.category_id}">${panel.escapeHtml(category.category_name)}</option>`
    ).join('');
    document.getElementById('book-category-filter').insertAdjacentHTML('beforeend', categoryOptions);
    document.getElementById('book-category').insertAdjacentHTML('beforeend', categoryOptions);

    document.getElementById('author-options').innerHTML = state.authors.length
      ? state.authors.map((author) => `
          <label>
            <input type="checkbox" name="author_ids" value="${author.author_id}">
            <span>${panel.escapeHtml(author.author_name)}</span>
          </label>`).join('')
      : '<span class="form-hint">No authors are available in the database.</span>';
  }

  function renderBooks(books) {
    if (books.length === 0) {
      rows.innerHTML = '<tr><td colspan="8"><div class="table-state">No books match your search.</div></td></tr>';
      return;
    }

    rows.innerHTML = books.map((book) => `
      <tr>
        <td class="primary-cell">${panel.escapeHtml(book.title)}</td>
        <td>${panel.escapeHtml(book.isbn || '—')}</td>
        <td>${panel.escapeHtml(book.category_name || 'Uncategorised')}</td>
        <td>${panel.escapeHtml(book.author_names || '—')}</td>
        <td>${Number(book.total_copies) || 0}</td>
        <td>${Number(book.available_copies) || 0}</td>
        <td>${Number(book.issued_copies) || 0}</td>
        <td><div class="table-actions">
          <button class="button button-secondary" type="button" data-action="view" data-id="${book.book_id}">View</button>
          <button class="button button-secondary" type="button" data-action="edit" data-id="${book.book_id}">Edit</button>
          <button class="button button-danger" type="button" data-action="delete" data-id="${book.book_id}">Delete</button>
        </div></td>
      </tr>`).join('');
  }

  async function loadBooks() {
    rows.innerHTML = '<tr><td colspan="8"><div class="table-state"><span class="loading-indicator"></span>Loading books…</div></td></tr>';
    try {
      const params = new URLSearchParams({
        page: String(state.page),
        limit: String(pageSize),
        search: state.search,
        category_id: state.categoryId
      });
      const response = await panel.request(`/admin/books?${params.toString()}`);
      renderBooks(response.data);
      const result = response.pagination;
      count.textContent = `${result.total} book${result.total === 1 ? '' : 's'} found`;
      pagination.innerHTML = panel.paginationMarkup(result.page, result.totalPages);
    } catch (error) {
      rows.innerHTML = `<tr><td colspan="8"><div class="table-state is-error">${panel.escapeHtml(error.message)}</div></td></tr>`;
      count.textContent = 'Could not load books';
      pagination.innerHTML = '';
    }
  }

  function openBookDialog(book) {
    bookForm.reset();
    showFormError('book-form-error', '');
    document.getElementById('book-dialog-title').textContent = book ? 'Edit book' : 'Add a book';
    document.getElementById('save-book').textContent = book ? 'Save changes' : 'Save book';
    document.getElementById('book-title').value = book ? book.title : '';
    document.getElementById('book-isbn').value = book && book.isbn ? book.isbn : '';
    document.getElementById('book-year').value = book && book.publication_year
      ? book.publication_year
      : '';
    document.getElementById('book-category').value = book && book.category_id
      ? String(book.category_id)
      : '';

    const selectedAuthors = new Set((book && book.authors || []).map((author) => String(author.author_id)));
    document.querySelectorAll('#author-options input[type="checkbox"]').forEach((input) => {
      input.checked = selectedAuthors.has(input.value);
    });
    bookDialog.dataset.bookId = book ? String(book.book_id) : '';
    bookDialog.showModal();
  }

  async function fetchBook(bookId) {
    const response = await panel.request(`/admin/books/${bookId}`);
    return response.data;
  }

  async function openDetails(bookId) {
    try {
      const book = await fetchBook(bookId);
      state.currentBook = book;
      state.currentCopies = book.copies;
      document.getElementById('book-details').innerHTML = `
        <div class="detail-grid">
          <div class="detail-item"><span>Title</span><strong>${panel.escapeHtml(book.title)}</strong></div>
          <div class="detail-item"><span>ISBN</span><strong>${panel.escapeHtml(book.isbn || 'Not recorded')}</strong></div>
          <div class="detail-item"><span>Publication year</span><strong>${panel.escapeHtml(book.publication_year || 'Not recorded')}</strong></div>
          <div class="detail-item"><span>Category</span><strong>${panel.escapeHtml(book.category_name || 'Uncategorised')}</strong></div>
          <div class="detail-item"><span>Authors</span><strong>${panel.escapeHtml(book.authors.map((author) => author.author_name).join(', ') || 'Not recorded')}</strong></div>
          <div class="detail-item"><span>Copies</span><strong>${book.copies.length}</strong></div>
        </div>`;
      renderCopies(book.copies);
      document.getElementById('copy-accessions').value = '';
      showFormError('copy-form-error', '');
      detailsDialog.showModal();
    } catch (error) {
      panel.showToast(error.message || 'Book details could not be loaded.', 'error');
    }
  }

  function renderCopies(copies) {
    const target = document.getElementById('copy-rows');
    if (copies.length === 0) {
      target.innerHTML = '<tr><td colspan="3"><div class="table-state">No physical copies have been added.</div></td></tr>';
      return;
    }
    target.innerHTML = copies.map((copy) => {
      const actions = copy.status === 'issued'
        ? '<span class="form-hint">Return the loan to release this copy.</span>'
        : `<button class="button button-secondary" type="button" data-copy-action="status" data-copy-id="${copy.copy_id}" data-status="${copy.status === 'available' ? 'maintenance' : 'available'}">${copy.status === 'available' ? 'Set maintenance' : 'Mark available'}</button>
           <button class="button button-danger" type="button" data-copy-action="delete" data-copy-id="${copy.copy_id}">Delete</button>`;
      return `<tr>
        <td class="primary-cell">${panel.escapeHtml(copy.accession_number)}</td>
        <td>${statusPill(copy.status)}</td>
        <td><div class="table-actions">${actions}</div></td>
      </tr>`;
    }).join('');
  }

  async function saveBook(event) {
    event.preventDefault();
    showFormError('book-form-error', '');
    const submit = document.getElementById('save-book');
    submit.disabled = true;
    const body = {
      title: document.getElementById('book-title').value,
      isbn: document.getElementById('book-isbn').value,
      publication_year: document.getElementById('book-year').value || null,
      category_id: document.getElementById('book-category').value || null,
      author_ids: Array.from(document.querySelectorAll('#author-options input:checked'))
        .map((input) => Number(input.value))
    };
    const bookId = bookDialog.dataset.bookId;

    try {
      await panel.request(
        bookId ? `/admin/books/${bookId}` : '/admin/books',
        bookId ? 'PUT' : 'POST',
        body
      );
      bookDialog.close();
      panel.showToast(bookId ? 'Book details updated.' : 'Book added to the catalogue.', 'success');
      await loadBooks();
    } catch (error) {
      showFormError('book-form-error', error.message || 'The book could not be saved.');
    } finally {
      submit.disabled = false;
    }
  }

  async function addCopies(event) {
    event.preventDefault();
    showFormError('copy-form-error', '');
    const accessionNumbers = document.getElementById('copy-accessions').value
      .split(/\r?\n/)
      .map((value) => value.trim())
      .filter(Boolean);
    const submit = document.getElementById('add-copies');
    submit.disabled = true;
    try {
      await panel.request(
        `/admin/books/${state.currentBook.book_id}/copies`,
        'POST',
        { accession_numbers: accessionNumbers }
      );
      panel.showToast('Physical copies added.', 'success');
      await openDetails(state.currentBook.book_id);
      await loadBooks();
    } catch (error) {
      showFormError('copy-form-error', error.message || 'Copies could not be added.');
    } finally {
      submit.disabled = false;
    }
  }

  document.getElementById('add-book').addEventListener('click', function () {
    openBookDialog(null);
  });
  bookForm.addEventListener('submit', saveBook);
  document.getElementById('copy-form').addEventListener('submit', addCopies);

  document.getElementById('book-search').addEventListener('input', function (event) {
    window.clearTimeout(loadBooks.searchTimer);
    loadBooks.searchTimer = window.setTimeout(function () {
      state.search = event.target.value.trim();
      state.page = 1;
      loadBooks();
    }, 250);
  });
  document.getElementById('book-category-filter').addEventListener('change', function (event) {
    state.categoryId = event.target.value;
    state.page = 1;
    loadBooks();
  });
  document.getElementById('clear-book-filters').addEventListener('click', function () {
    document.getElementById('book-search').value = '';
    document.getElementById('book-category-filter').value = '';
    state.search = '';
    state.categoryId = '';
    state.page = 1;
    loadBooks();
  });

  pagination.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled) {
      return;
    }
    state.page = Number(button.dataset.page);
    loadBooks();
  });

  rows.addEventListener('click', async function (event) {
    const button = event.target.closest('button[data-action]');
    if (!button) {
      return;
    }
    const bookId = button.dataset.id;
    if (button.dataset.action === 'view') {
      await openDetails(bookId);
    } else if (button.dataset.action === 'edit') {
      try {
        openBookDialog(await fetchBook(bookId));
      } catch (error) {
        panel.showToast(error.message || 'Book details could not be loaded.', 'error');
      }
    } else if (button.dataset.action === 'delete') {
      if (!window.confirm('Delete this book? Books with physical copies or reservations cannot be deleted.')) {
        return;
      }
      try {
        await panel.request(`/admin/books/${bookId}`, 'DELETE');
        panel.showToast('Book deleted.', 'success');
        await loadBooks();
      } catch (error) {
        panel.showToast(error.message || 'The book could not be deleted.', 'error');
      }
    }
  });

  document.getElementById('copy-rows').addEventListener('click', async function (event) {
    const button = event.target.closest('button[data-copy-action]');
    if (!button || !state.currentBook) {
      return;
    }
    const bookId = state.currentBook.book_id;
    const copyId = button.dataset.copyId;

    if (button.dataset.copyAction === 'delete') {
      if (!window.confirm('Delete this physical copy? Copies with loan history cannot be deleted.')) {
        return;
      }
      try {
        await panel.request(`/admin/books/${bookId}/copies/${copyId}`, 'DELETE');
        panel.showToast('Physical copy deleted.', 'success');
      } catch (error) {
        panel.showToast(error.message || 'The copy could not be deleted.', 'error');
      }
    } else {
      try {
        await panel.request(`/admin/books/${bookId}/copies/${copyId}/status`, 'PUT', {
          status: button.dataset.status
        });
        panel.showToast('Copy status updated.', 'success');
      } catch (error) {
        panel.showToast(error.message || 'The copy status could not be updated.', 'error');
      }
    }
    await openDetails(bookId);
    await loadBooks();
  });

  document.getElementById('edit-detail-book').addEventListener('click', function () {
    if (!state.currentBook) {
      return;
    }
    detailsDialog.close();
    openBookDialog(state.currentBook);
  });

  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', function () {
      document.getElementById(button.dataset.close).close();
    });
  });

  window.AdminPanel.ready.then(async function (user) {
    if (!user) {
      return;
    }
    try {
      await loadOptions();
      await loadBooks();
    } catch (error) {
      rows.innerHTML = `<tr><td colspan="8"><div class="table-state is-error">${panel.escapeHtml(error.message)}</div></td></tr>`;
      count.textContent = 'Could not load books';
    }
  });
})();
