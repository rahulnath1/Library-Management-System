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

async function listReservations(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const status = req.query.status || '';
    if (status && !['pending', 'fulfilled', 'cancelled'].includes(status)) {
      throw new InputError('Reservation status filter is invalid.');
    }

    const pattern = `%${search}%`;
    const values = [search, pattern, pattern, status, status];
    const where = `WHERE (? = '' OR u.full_name LIKE ? OR b.title LIKE ?)
                   AND (? = '' OR r.status = ?)`;
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM reservations r
       INNER JOIN users u ON u.user_id = r.member_id
       INNER JOIN books b ON b.book_id = r.book_id
       ${where}`,
      values
    );
    const [reservations] = await pool.execute(
      `SELECT r.reservation_id, r.member_id, r.book_id, r.reservation_date, r.status,
              u.full_name AS member_name, u.email AS member_email,
              b.title AS book_title, b.isbn
       FROM reservations r
       INNER JOIN users u ON u.user_id = r.member_id
       INNER JOIN books b ON b.book_id = r.book_id
       ${where}
       ORDER BY (r.status = 'pending') DESC, r.reservation_date DESC, r.reservation_id DESC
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
    return sendDatabaseError(res, error, 'Reservations are temporarily unavailable.');
  }
}

async function updateReservationStatus(req, res) {
  try {
    const reservationId = positiveId(req.params.id, 'Reservation ID');
    const { status } = req.body || {};
    if (!['fulfilled', 'cancelled'].includes(status)) {
      throw new InputError('A pending reservation can only be fulfilled or cancelled.');
    }

    const result = await withTransaction(async (connection) => {
      const [reservations] = await connection.execute(
        `SELECT reservation_id, member_id, book_id, reservation_date, status
         FROM reservations
         WHERE reservation_id = ?
         FOR UPDATE`,
        [reservationId]
      );
      if (reservations.length === 0) {
        return { missing: true };
      }

      const reservation = reservations[0];
      if (reservation.status !== 'pending') {
        return { conflict: 'Only pending reservations can change status.' };
      }

      if (status === 'fulfilled') {
        const [matchingLoans] = await connection.execute(
          `SELECT l.loan_id
           FROM loans l
           INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
           WHERE l.member_id = ?
             AND bc.book_id = ?
             AND l.return_date IS NULL
             AND l.issue_date >= DATE(?)
           LIMIT 1`,
          [reservation.member_id, reservation.book_id, reservation.reservation_date]
        );
        if (matchingLoans.length === 0) {
          return {
            conflict: 'A reservation can be fulfilled only after a matching active loan exists for this member and book.'
          };
        }
      }

      await connection.execute(
        `UPDATE reservations
         SET status = ?
         WHERE reservation_id = ? AND status = 'pending'`,
        [status, reservationId]
      );
      return { updated: true };
    });

    if (result.missing) {
      return res.status(404).json({ status: 'error', message: 'Reservation not found.' });
    }
    if (result.conflict) {
      return res.status(409).json({ status: 'error', message: result.conflict });
    }
    return res.status(200).json({ status: 'ok', message: `Reservation ${status}.` });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Reservation status could not be updated.');
  }
}

module.exports = {
  listReservations,
  updateReservationStatus
};
