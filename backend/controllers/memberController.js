const pool = require('../config/db');
const {
  InputError,
  isRecord,
  pagination,
  positiveId,
  searchText,
  sendDatabaseError,
  sendInputError
} = require('../utils/adminValidation');

async function getDashboardStats(req, res) {
  try {
    const memberId = req.auth.user_id;
    const [rows] = await pool.execute(
      `SELECT
         (SELECT COUNT(*) FROM loans
          WHERE member_id = ? AND return_date IS NULL) AS active_loans,
         (SELECT COUNT(*) FROM reservations
          WHERE member_id = ? AND status = 'pending') AS pending_reservations,
         (SELECT COALESCE(SUM(f.amount - f.paid_amount), 0)
          FROM fines f
          INNER JOIN loans l ON l.loan_id = f.loan_id
          WHERE l.member_id = ?) AS outstanding_fine_balance`,
      [memberId, memberId, memberId]
    );

    return res.status(200).json({
      status: 'ok',
      data: {
        active_loans: Number(rows[0].active_loans),
        pending_reservations: Number(rows[0].pending_reservations),
        outstanding_fine_balance: Number(rows[0].outstanding_fine_balance)
      }
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'Dashboard statistics are temporarily unavailable.');
  }
}

async function createReservation(req, res) {
  try {
    if (!isRecord(req.body)) {
      throw new InputError('A reservation request is required.');
    }
    const bookId = positiveId(req.body.book_id, 'Book ID');
    const [result] = await pool.execute(
      'INSERT INTO reservations (member_id, book_id) VALUES (?, ?)',
      [req.auth.user_id, bookId]
    );

    return res.status(201).json({
      status: 'ok',
      message: 'Reservation placed.',
      data: { reservation_id: result.insertId }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    if (error.code === 'ER_SIGNAL_EXCEPTION') {
      return res.status(409).json({
        status: 'error',
        message: 'This book can be reserved only when no physical copies are available.'
      });
    }
    return sendDatabaseError(res, error, 'The reservation could not be placed.');
  }
}

async function listReservations(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const status = req.query.status || '';
    if (status && !['pending', 'fulfilled', 'cancelled'].includes(status)) {
      throw new InputError('Reservation status filter is invalid.');
    }

    const pattern = `%${search}%`;
    const values = [req.auth.user_id, search, pattern, pattern, status, status];
    const where = `WHERE r.member_id = ?
                   AND (? = '' OR b.title LIKE ? OR COALESCE(b.isbn, '') LIKE ?)
                   AND (? = '' OR r.status = ?)`;
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM reservations r
       INNER JOIN books b ON b.book_id = r.book_id
       ${where}`,
      values
    );
    const [reservations] = await pool.execute(
      `SELECT r.reservation_id, r.book_id, r.reservation_date, r.status,
              b.title AS book_title, b.isbn
       FROM reservations r
       INNER JOIN books b ON b.book_id = r.book_id
       ${where}
       ORDER BY r.reservation_date DESC, r.reservation_id DESC
       LIMIT ? OFFSET ?`,
      [...values, pageSize, offset]
    );
    const total = Number(countRows[0].total);

    return res.status(200).json({
      status: 'ok',
      data: reservations,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Your reservations are temporarily unavailable.');
  }
}

async function listLoans(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const status = req.query.status || '';
    if (status && !['active', 'returned', 'overdue'].includes(status)) {
      throw new InputError('Loan status filter is invalid.');
    }

    const statusClause = status === 'active'
      ? 'AND l.return_date IS NULL'
      : status === 'returned'
        ? 'AND l.return_date IS NOT NULL'
        : status === 'overdue'
          ? 'AND l.return_date IS NULL AND l.due_date < CURRENT_DATE'
          : '';
    const pattern = `%${search}%`;
    const joins = `
      FROM loans l
      INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
      INNER JOIN books b ON b.book_id = bc.book_id
      WHERE l.member_id = ?
        AND (? = '' OR b.title LIKE ? OR COALESCE(b.isbn, '') LIKE ?
          OR bc.accession_number LIKE ?)
      ${statusClause}`;
    const values = [req.auth.user_id, search, pattern, pattern, pattern];
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total ${joins}`,
      values
    );
    const [loans] = await pool.execute(
      `SELECT
         l.loan_id,
         l.issue_date,
         l.due_date,
         l.return_date,
         b.title AS book_title,
         b.isbn,
         bc.accession_number,
         CASE
           WHEN l.return_date IS NOT NULL THEN 'returned'
           WHEN l.due_date < CURRENT_DATE THEN 'overdue'
           ELSE 'active'
         END AS loan_status
       ${joins}
       ORDER BY l.issue_date DESC, l.loan_id DESC
       LIMIT ? OFFSET ?`,
      [...values, pageSize, offset]
    );
    const total = Number(countRows[0].total);

    return res.status(200).json({
      status: 'ok',
      data: loans,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Your loans are temporarily unavailable.');
  }
}

async function listFines(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const pattern = `%${search}%`;
    const joins = `
      FROM fines f
      INNER JOIN loans l ON l.loan_id = f.loan_id
      INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
      INNER JOIN books b ON b.book_id = bc.book_id
      WHERE l.member_id = ?
        AND (? = '' OR b.title LIKE ? OR COALESCE(b.isbn, '') LIKE ?)
    `;
    const values = [req.auth.user_id, search, pattern, pattern];
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total ${joins}`,
      values
    );
    const [fines] = await pool.execute(
      `SELECT
         f.fine_id,
         f.loan_id,
         f.amount,
         f.paid_amount,
         f.amount - f.paid_amount AS balance_due,
         f.fine_date,
         b.title AS book_title,
         bc.accession_number,
         CASE WHEN f.paid_amount >= f.amount THEN 'paid' ELSE 'unpaid' END AS payment_status
       ${joins}
       ORDER BY f.fine_date DESC, f.fine_id DESC
       LIMIT ? OFFSET ?`,
      [...values, pageSize, offset]
    );
    const total = Number(countRows[0].total);

    return res.status(200).json({
      status: 'ok',
      data: fines,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Your fine records are temporarily unavailable.');
  }
}

module.exports = {
  createReservation,
  getDashboardStats,
  listFines,
  listLoans,
  listReservations
};
