const pool = require('../config/db');
const { withTransaction } = require('../utils/adminDatabase');
const {
  InputError,
  pagination,
  positiveId,
  searchText,
  sendDatabaseError,
  sendInputError
} = require('../utils/adminValidation');

function amountToCents(value, label) {
  if (
    (typeof value !== 'string' && typeof value !== 'number')
    || !/^\d{1,6}(?:\.\d{1,2})?$/.test(String(value))
  ) {
    throw new InputError(`${label} must be a positive amount with up to two decimal places.`);
  }
  const cents = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(cents) || cents < 1) {
    throw new InputError(`${label} must be greater than zero.`);
  }
  return cents;
}

async function listFines(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const status = req.query.status || '';
    if (status && !['paid', 'unpaid'].includes(status)) {
      throw new InputError('Fine payment filter is invalid.');
    }

    const pattern = `%${search}%`;
    const statusClause = status === 'paid'
      ? 'AND f.paid_amount >= f.amount'
      : status === 'unpaid'
        ? 'AND f.paid_amount < f.amount'
        : '';
    const joins = `
      FROM fines f
      INNER JOIN loans l ON l.loan_id = f.loan_id
      INNER JOIN users u ON u.user_id = l.member_id
      INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
      INNER JOIN books b ON b.book_id = bc.book_id
      WHERE (? = '' OR u.full_name LIKE ? OR b.title LIKE ?)
      ${statusClause}`;
    const values = [search, pattern, pattern];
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
         l.member_id,
         l.issue_date,
         l.due_date,
         l.return_date,
         u.full_name AS member_name,
         b.book_id,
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
    return sendDatabaseError(res, error, 'Fines are temporarily unavailable.');
  }
}

async function recordFinePayment(req, res) {
  try {
    const fineId = positiveId(req.params.id, 'Fine ID');
    const amountCents = amountToCents(req.body && req.body.amount, 'Payment');
    const result = await withTransaction(async (connection) => {
      const [fines] = await connection.execute(
        `SELECT fine_id, amount, paid_amount
         FROM fines
         WHERE fine_id = ?
         FOR UPDATE`,
        [fineId]
      );
      if (fines.length === 0) {
        return { missing: true };
      }

      const fine = fines[0];
      const amountCentsDue = Math.round(Number(fine.amount) * 100);
      const paidCents = Math.round(Number(fine.paid_amount) * 100);
      const balanceCents = amountCentsDue - paidCents;
      if (amountCents > balanceCents) {
        return { conflict: 'Payment cannot exceed the outstanding balance.' };
      }

      const updatedPaid = ((paidCents + amountCents) / 100).toFixed(2);
      await connection.execute(
        'UPDATE fines SET paid_amount = ? WHERE fine_id = ?',
        [updatedPaid, fineId]
      );
      return {
        paid_amount: updatedPaid,
        balance_due: ((balanceCents - amountCents) / 100).toFixed(2)
      };
    });

    if (result.missing) {
      return res.status(404).json({ status: 'error', message: 'Fine not found.' });
    }
    if (result.conflict) {
      return res.status(409).json({ status: 'error', message: result.conflict });
    }
    return res.status(200).json({
      status: 'ok',
      message: 'Payment recorded.',
      data: result
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'The fine payment could not be recorded.');
  }
}

module.exports = {
  listFines,
  recordFinePayment
};
