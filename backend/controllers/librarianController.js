const pool = require('../config/db');
const { listLoans } = require('./adminLoansController');
const {
  InputError,
  pagination,
  positiveId,
  searchText,
  sendDatabaseError,
  sendInputError
} = require('../utils/adminValidation');

async function getDashboardStats(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT
         (SELECT COUNT(*) FROM books) AS total_books,
         (SELECT COUNT(*) FROM book_copies WHERE status = 'available') AS available_copies,
         (SELECT COUNT(*) FROM users WHERE role = 'member' AND is_active = TRUE) AS active_members,
         (SELECT COUNT(*) FROM loans WHERE return_date IS NULL) AS active_loans,
         (SELECT COUNT(*) FROM loans WHERE return_date IS NULL AND due_date < CURRENT_DATE) AS overdue_loans`
    );
    const stats = Object.fromEntries(
      Object.entries(rows[0]).map(([key, value]) => [key, Number(value)])
    );

    return res.status(200).json({ status: 'ok', data: stats });
  } catch (error) {
    return sendDatabaseError(res, error, 'Dashboard statistics are temporarily unavailable.');
  }
}

async function listAvailableCopies(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const pattern = `%${search}%`;
    const where = `WHERE bc.status = 'available'
                   AND (? = '' OR b.title LIKE ? OR COALESCE(b.isbn, '') LIKE ?
                     OR bc.accession_number LIKE ?)`;
    const values = [search, pattern, pattern, pattern];
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM book_copies bc
       INNER JOIN books b ON b.book_id = bc.book_id
       ${where}`,
      values
    );
    const [copies] = await pool.execute(
      `SELECT bc.copy_id, bc.book_id, bc.accession_number, b.title, b.isbn
       FROM book_copies bc
       INNER JOIN books b ON b.book_id = bc.book_id
       ${where}
       ORDER BY b.title, bc.accession_number
       LIMIT ? OFFSET ?`,
      [...values, pageSize, offset]
    );
    const total = Number(countRows[0].total);

    return res.status(200).json({
      status: 'ok',
      data: copies,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Available copies are temporarily unavailable.');
  }
}

async function listMembers(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const pattern = `%${search}%`;
    const where = `WHERE role = 'member'
                   AND (? = '' OR full_name LIKE ? OR email LIKE ?)`;
    const values = [search, pattern, pattern];
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM users ${where}`,
      values
    );
    const [members] = await pool.execute(
      `SELECT user_id, full_name, email, phone, member_type, is_active, created_at
       FROM users
       ${where}
       ORDER BY full_name, user_id
       LIMIT ? OFFSET ?`,
      [...values, pageSize, offset]
    );
    const total = Number(countRows[0].total);

    return res.status(200).json({
      status: 'ok',
      data: members,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Member records are temporarily unavailable.');
  }
}

async function getMember(req, res) {
  try {
    const memberId = positiveId(req.params.id, 'Member ID');
    const [members] = await pool.execute(
      `SELECT user_id, full_name, email, phone, member_type, is_active, created_at
       FROM users
       WHERE user_id = ? AND role = 'member'
       LIMIT 1`,
      [memberId]
    );
    if (members.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Member not found.' });
    }
    return res.status(200).json({ status: 'ok', data: members[0] });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Member details are temporarily unavailable.');
  }
}

async function listCurrentLoans(req, res) {
  const status = req.query.status === undefined ? 'active' : req.query.status;
  if (!['active', 'overdue'].includes(status)) {
    return sendInputError(res, new InputError('Loan status filter must be active or overdue.'));
  }

  return listLoans({ query: { ...req.query, status } }, res);
}

module.exports = {
  getDashboardStats,
  getMember,
  listAvailableCopies,
  listCurrentLoans,
  listMembers
};
