const pool = require('../config/db');
const { withTransaction } = require('../utils/adminDatabase');
const {
  InputError,
  isRecord,
  optionalId,
  optionalText,
  pagination,
  positiveId,
  requiredText,
  searchText,
  sendDatabaseError,
  sendInputError
} = require('../utils/adminValidation');

function parseBook(body) {
  if (!isRecord(body)) {
    throw new InputError('A book object is required.');
  }

  const isbn = optionalText(body.isbn, 'ISBN', 20);
  const title = requiredText(body.title, 'Title', 200);
  const categoryId = optionalId(body.category_id, 'Category');
  let publicationYear = null;

  if (body.publication_year !== undefined && body.publication_year !== null && body.publication_year !== '') {
    publicationYear = Number(body.publication_year);
    if (!Number.isInteger(publicationYear) || publicationYear < 1 || publicationYear > 9999) {
      throw new InputError('Publication year must be a whole number between 1 and 9999.');
    }
  }

  if (body.author_ids !== undefined && !Array.isArray(body.author_ids)) {
    throw new InputError('Authors must be provided as a list of author IDs.');
  }
  const authorIds = (body.author_ids || []).map((authorId) => positiveId(authorId, 'Author ID'));
  if (authorIds.length > 100 || new Set(authorIds).size !== authorIds.length) {
    throw new InputError('Select no more than 100 unique authors.');
  }

  return {
    isbn,
    title,
    publicationYear,
    categoryId,
    authorIds
  };
}

async function validateBookReferences(connection, categoryId, authorIds) {
  if (categoryId !== null) {
    const [categories] = await connection.execute(
      'SELECT category_id FROM categories WHERE category_id = ?',
      [categoryId]
    );
    if (categories.length === 0) {
      throw new InputError('Select an existing category.');
    }
  }

  if (authorIds.length > 0) {
    const placeholders = authorIds.map(() => '?').join(', ');
    const [authors] = await connection.execute(
      `SELECT author_id FROM authors WHERE author_id IN (${placeholders})`,
      authorIds
    );
    if (authors.length !== authorIds.length) {
      throw new InputError('Select only existing authors.');
    }
  }
}

async function getBookOptions(req, res) {
  try {
    const [categories] = await pool.execute(
      'SELECT category_id, category_name, description FROM categories ORDER BY category_name'
    );
    const [authors] = await pool.execute(
      'SELECT author_id, author_name FROM authors ORDER BY author_name'
    );

    return res.status(200).json({
      status: 'ok',
      data: { categories, authors }
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'Book form options are temporarily unavailable.');
  }
}

async function listBooks(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const categoryId = optionalId(req.query.category_id, 'Category');
    const searchPattern = `%${search}%`;
    const filters = `
      WHERE (? = ''
        OR b.title LIKE ?
        OR COALESCE(b.isbn, '') LIKE ?
        OR EXISTS (
          SELECT 1
          FROM book_authors search_ba
          INNER JOIN authors search_a ON search_a.author_id = search_ba.author_id
          WHERE search_ba.book_id = b.book_id
            AND search_a.author_name LIKE ?
        ))
        AND (? IS NULL OR b.category_id = ?)`;
    const filterValues = [
      search,
      searchPattern,
      searchPattern,
      searchPattern,
      categoryId,
      categoryId
    ];

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM books b ${filters}`,
      filterValues
    );
    const [books] = await pool.execute(
      `SELECT
         b.book_id,
         b.isbn,
         b.title,
         b.publication_year,
         b.category_id,
         c.category_name,
         COUNT(DISTINCT bc.copy_id) AS total_copies,
         COUNT(DISTINCT CASE WHEN bc.status = 'available' THEN bc.copy_id END) AS available_copies,
         COUNT(DISTINCT CASE WHEN bc.status = 'issued' THEN bc.copy_id END) AS issued_copies,
         COUNT(DISTINCT CASE WHEN bc.status = 'maintenance' THEN bc.copy_id END) AS maintenance_copies,
         GROUP_CONCAT(DISTINCT a.author_name ORDER BY a.author_name SEPARATOR ', ') AS author_names
       FROM books b
       LEFT JOIN categories c ON c.category_id = b.category_id
       LEFT JOIN book_copies bc ON bc.book_id = b.book_id
       LEFT JOIN book_authors ba ON ba.book_id = b.book_id
       LEFT JOIN authors a ON a.author_id = ba.author_id
       ${filters}
       GROUP BY b.book_id, b.isbn, b.title, b.publication_year, b.category_id, c.category_name
       ORDER BY b.title, b.book_id
       LIMIT ? OFFSET ?`,
      [...filterValues, pageSize, offset]
    );
    const total = Number(countRows[0].total);

    return res.status(200).json({
      status: 'ok',
      data: books,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Books are temporarily unavailable.');
  }
}

async function getBook(req, res) {
  let bookId;
  try {
    bookId = positiveId(req.params.id, 'Book ID');
    const [books] = await pool.execute(
      `SELECT b.book_id, b.isbn, b.title, b.publication_year,
              b.category_id, c.category_name
       FROM books b
       LEFT JOIN categories c ON c.category_id = b.category_id
       WHERE b.book_id = ?
       LIMIT 1`,
      [bookId]
    );
    if (books.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Book not found.' });
    }

    const [authors] = await pool.execute(
      `SELECT a.author_id, a.author_name
       FROM book_authors ba
       INNER JOIN authors a ON a.author_id = ba.author_id
       WHERE ba.book_id = ?
       ORDER BY a.author_name`,
      [bookId]
    );
    const [copies] = await pool.execute(
      `SELECT copy_id, accession_number, status
       FROM book_copies
       WHERE book_id = ?
       ORDER BY accession_number`,
      [bookId]
    );

    return res.status(200).json({
      status: 'ok',
      data: { ...books[0], authors, copies }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Book details are temporarily unavailable.');
  }
}

async function createBook(req, res) {
  let book;
  try {
    book = parseBook(req.body);
    const bookId = await withTransaction(async (connection) => {
      await validateBookReferences(connection, book.categoryId, book.authorIds);
      const [result] = await connection.execute(
        `INSERT INTO books (isbn, title, publication_year, category_id)
         VALUES (?, ?, ?, ?)`,
        [book.isbn, book.title, book.publicationYear, book.categoryId]
      );
      if (book.authorIds.length > 0) {
        const values = book.authorIds.map(() => '(?, ?)').join(', ');
        const params = book.authorIds.flatMap((authorId) => [result.insertId, authorId]);
        await connection.execute(
          `INSERT INTO book_authors (book_id, author_id) VALUES ${values}`,
          params
        );
      }
      return result.insertId;
    });

    return res.status(201).json({
      status: 'ok',
      data: { book_id: bookId }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'The book could not be saved.', 'That ISBN is already in use.');
  }
}

async function updateBook(req, res) {
  let bookId;
  let book;
  try {
    bookId = positiveId(req.params.id, 'Book ID');
    book = parseBook(req.body);
    const updated = await withTransaction(async (connection) => {
      await validateBookReferences(connection, book.categoryId, book.authorIds);
      const [existing] = await connection.execute(
        'SELECT book_id FROM books WHERE book_id = ? FOR UPDATE',
        [bookId]
      );
      if (existing.length === 0) {
        return false;
      }

      await connection.execute(
        `UPDATE books
         SET isbn = ?, title = ?, publication_year = ?, category_id = ?
         WHERE book_id = ?`,
        [book.isbn, book.title, book.publicationYear, book.categoryId, bookId]
      );
      await connection.execute('DELETE FROM book_authors WHERE book_id = ?', [bookId]);
      if (book.authorIds.length > 0) {
        const values = book.authorIds.map(() => '(?, ?)').join(', ');
        const params = book.authorIds.flatMap((authorId) => [bookId, authorId]);
        await connection.execute(
          `INSERT INTO book_authors (book_id, author_id) VALUES ${values}`,
          params
        );
      }
      return true;
    });

    if (!updated) {
      return res.status(404).json({ status: 'error', message: 'Book not found.' });
    }
    return res.status(200).json({ status: 'ok', message: 'Book updated.' });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'The book could not be updated.', 'That ISBN is already in use.');
  }
}

async function deleteBook(req, res) {
  try {
    const bookId = positiveId(req.params.id, 'Book ID');
    const [result] = await pool.execute('DELETE FROM books WHERE book_id = ?', [bookId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ status: 'error', message: 'Book not found.' });
    }
    return res.status(200).json({ status: 'ok', message: 'Book deleted.' });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({
        status: 'error',
        message: 'This book cannot be deleted while physical copies or reservations refer to it.'
      });
    }
    return sendDatabaseError(res, error, 'The book could not be deleted.');
  }
}

async function addBookCopies(req, res) {
  try {
    const bookId = positiveId(req.params.id, 'Book ID');
    if (!isRecord(req.body) || !Array.isArray(req.body.accession_numbers)) {
      throw new InputError('Accession numbers must be provided as a list.');
    }
    const accessionNumbers = req.body.accession_numbers.map((value) =>
      requiredText(value, 'Accession number', 40)
    );
    if (
      accessionNumbers.length < 1
      || accessionNumbers.length > 50
      || new Set(accessionNumbers).size !== accessionNumbers.length
    ) {
      throw new InputError('Provide between 1 and 50 unique accession numbers.');
    }

    await withTransaction(async (connection) => {
      const [books] = await connection.execute(
        'SELECT book_id FROM books WHERE book_id = ? FOR UPDATE',
        [bookId]
      );
      if (books.length === 0) {
        throw new InputError('Book not found.');
      }
      const values = accessionNumbers.map(() => '(?, ?)').join(', ');
      const params = accessionNumbers.flatMap((accessionNumber) => [bookId, accessionNumber]);
      await connection.execute(
        `INSERT INTO book_copies (book_id, accession_number) VALUES ${values}`,
        params
      );
    });

    return res.status(201).json({
      status: 'ok',
      message: 'Physical copies added.',
      count: accessionNumbers.length
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(
      res,
      error,
      'Physical copies could not be added.',
      'An accession number is already in use.'
    );
  }
}

async function updateCopyStatus(req, res) {
  try {
    const bookId = positiveId(req.params.id, 'Book ID');
    const copyId = positiveId(req.params.copyId, 'Copy ID');
    if (!isRecord(req.body) || !['available', 'maintenance'].includes(req.body.status)) {
      throw new InputError('Copy status can only be set to available or maintenance.');
    }

    const result = await withTransaction(async (connection) => {
      const [copies] = await connection.execute(
        `SELECT status
         FROM book_copies
         WHERE copy_id = ? AND book_id = ?
         FOR UPDATE`,
        [copyId, bookId]
      );
      if (copies.length === 0) {
        return { missing: true };
      }
      if (copies[0].status === 'issued') {
        return { conflict: 'An issued copy can only be made available by returning its loan.' };
      }

      const [activeLoans] = await connection.execute(
        'SELECT loan_id FROM loans WHERE copy_id = ? AND return_date IS NULL LIMIT 1',
        [copyId]
      );
      if (activeLoans.length > 0) {
        return { conflict: 'A copy with an active loan cannot be changed.' };
      }

      await connection.execute(
        'UPDATE book_copies SET status = ? WHERE copy_id = ? AND book_id = ?',
        [req.body.status, copyId, bookId]
      );
      return { updated: true };
    });

    if (result.missing) {
      return res.status(404).json({ status: 'error', message: 'Physical copy not found.' });
    }
    if (result.conflict) {
      return res.status(409).json({ status: 'error', message: result.conflict });
    }
    return res.status(200).json({ status: 'ok', message: 'Copy status updated.' });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'The copy status could not be updated.');
  }
}

async function deleteBookCopy(req, res) {
  try {
    const bookId = positiveId(req.params.id, 'Book ID');
    const copyId = positiveId(req.params.copyId, 'Copy ID');
    const result = await withTransaction(async (connection) => {
      const [copies] = await connection.execute(
        `SELECT status
         FROM book_copies
         WHERE copy_id = ? AND book_id = ?
         FOR UPDATE`,
        [copyId, bookId]
      );
      if (copies.length === 0) {
        return { missing: true };
      }
      if (copies[0].status === 'issued') {
        return { conflict: 'An issued copy cannot be deleted.' };
      }
      const [deleted] = await connection.execute(
        'DELETE FROM book_copies WHERE copy_id = ? AND book_id = ?',
        [copyId, bookId]
      );
      return { deleted: deleted.affectedRows === 1 };
    });

    if (result.missing) {
      return res.status(404).json({ status: 'error', message: 'Physical copy not found.' });
    }
    if (result.conflict) {
      return res.status(409).json({ status: 'error', message: result.conflict });
    }
    return res.status(200).json({ status: 'ok', message: 'Physical copy deleted.' });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(
      res,
      error,
      'The physical copy could not be deleted.',
      'The accession number is already in use.'
    );
  }
}

module.exports = {
  addBookCopies,
  createBook,
  deleteBook,
  deleteBookCopy,
  getBook,
  getBookOptions,
  listBooks,
  updateBook,
  updateCopyStatus
};
