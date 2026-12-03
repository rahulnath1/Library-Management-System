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

async function getLoanOptions(req, res) {
  try {
    const [members] = await pool.execute(
      `SELECT user_id, full_name, email, member_type
       FROM users
       WHERE role = 'member' AND is_active = TRUE
       ORDER BY full_name`
    );
    const [copies] = await pool.execute(
      `SELECT bc.copy_id, bc.book_id, bc.accession_number, b.title
       FROM book_copies bc
       INNER JOIN books b ON b.book_id = bc.book_id
       WHERE bc.status = 'available'
       ORDER BY b.title, bc.accession_number`
    );

    return res.status(200).json({
      status: 'ok',
      data: { members, available_copies: copies }
    });
  } catch (error) {
    return sendDatabaseError(res, error, 'Loan form options are temporarily unavailable.');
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

    const pattern = `%${search}%`;
    const statusClause = status === 'active'
      ? 'AND l.return_date IS NULL'
      : status === 'returned'
        ? 'AND l.return_date IS NOT NULL'
        : status === 'overdue'
          ? 'AND l.return_date IS NULL AND l.due_date < CURRENT_DATE'
          : '';
    const joins = `
      FROM loans l
      INNER JOIN users u ON u.user_id = l.member_id
      INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
      INNER JOIN books b ON b.book_id = bc.book_id
      WHERE (? = ''
        OR u.full_name LIKE ?
        OR b.title LIKE ?
        OR bc.accession_number LIKE ?)
      ${statusClause}`;
    const searchValues = [search, pattern, pattern, pattern];
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total ${joins}`,
      searchValues
    );
    const [loans] = await pool.execute(
      `SELECT
         l.loan_id,
         l.copy_id,
         l.member_id,
         l.issued_by,
         l.issue_date,
         l.due_date,
         l.return_date,
         u.full_name AS member_name,
         u.email AS member_email,
         b.book_id,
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
      [...searchValues, pageSize, offset]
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
    return sendDatabaseError(res, error, 'Loans are temporarily unavailable.');
  }
}

async function issueLoan(req, res) {
  try {
    if (!isRecord(req.body)) {
      throw new InputError('A loan request is required.');
    }
    const copyId = positiveId(req.body.copy_id, 'Copy ID');
    const memberId = positiveId(req.body.member_id, 'Member ID');

    await pool.query('CALL issue_book(?, ?, ?)', [
      copyId,
      memberId,
      req.auth.user_id
    ]);

    return res.status(201).json({
      status: 'ok',
      message: 'Book issued. The database procedure set the 14-day due date.'
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    if (error.code === 'ER_SIGNAL_EXCEPTION') {
      return res.status(409).json({
        status: 'error',
        message: 'The copy could not be issued. Check availability, member status, and the active-loan limit.'
      });
    }
    if (error.code === 'ER_SP_DOES_NOT_EXIST') {
      return res.status(503).json({
        status: 'error',
        message: 'The issue_book procedure is unavailable. Apply the database procedures script.'
      });
    }
    return sendDatabaseError(res, error, 'The book could not be issued.');
  }
}

async function returnLoan(req, res) {
  try {
    const loanId = positiveId(req.params.id, 'Loan ID');
    await pool.query('CALL return_book(?)', [loanId]);

    const [loans] = await pool.execute(
      `SELECT loan_id, copy_id, member_id, issue_date, due_date, return_date
       FROM loans
       WHERE loan_id = ?
       LIMIT 1`,
      [loanId]
    );

    return res.status(200).json({
      status: 'ok',
      message: 'Book returned. Database triggers handled the copy status and any fine.',
      data: loans[0] || null
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    if (error.code === 'ER_SIGNAL_EXCEPTION') {
      return res.status(409).json({
        status: 'error',
        message: 'This loan does not exist or has already been returned.'
      });
    }
    if (error.code === 'ER_SP_DOES_NOT_EXIST') {
      return res.status(503).json({
        status: 'error',
        message: 'The return_book procedure is unavailable. Apply the database procedures script.'
      });
    }
    return sendDatabaseError(res, error, 'The book could not be returned.');
  }
}

module.exports = {
  getLoanOptions,
  issueLoan,
  listLoans,
  returnLoan
};
