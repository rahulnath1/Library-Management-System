const pool = require('../config/db');

async function getDashboardStats(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT
         (SELECT COUNT(*) FROM books) AS total_books,
         (SELECT COUNT(*) FROM book_copies) AS total_copies,
         (SELECT COUNT(*) FROM users) AS registered_users,
         (SELECT COUNT(*) FROM loans WHERE return_date IS NULL) AS active_loans,
         (SELECT COUNT(*) FROM reservations WHERE status = 'pending') AS pending_reservations,
         (SELECT COALESCE(SUM(amount - paid_amount), 0) FROM fines) AS outstanding_fines`
    );

    if (!rows[0]) {
      return res.status(503).json({
        status: 'error',
        message: 'Dashboard statistics are temporarily unavailable'
      });
    }

    const rawStats = Object.fromEntries(
      Object.entries(rows[0]).map(([key, value]) => [key, Number(value)])
    );
    const countKeys = [
      'total_books',
      'total_copies',
      'registered_users',
      'active_loans',
      'pending_reservations'
    ];
    if (
      countKeys.some((key) => !Number.isSafeInteger(rawStats[key]) || rawStats[key] < 0)
      || !Number.isFinite(rawStats.outstanding_fines)
      || rawStats.outstanding_fines < 0
    ) {
      console.error('Dashboard statistics query returned an invalid count');
      return res.status(503).json({
        status: 'error',
        message: 'Dashboard statistics are temporarily unavailable'
      });
    }

    rawStats.outstanding_fines = Number(rawStats.outstanding_fines.toFixed(2));
    const [recentActivity] = await pool.execute(
      `SELECT activity_type, activity_at, description
       FROM (
         SELECT
           'loan_issued' AS activity_type,
           l.issue_date AS activity_at,
           CONCAT(u.full_name, ' borrowed ', b.title) AS description
         FROM loans l
         INNER JOIN users u ON u.user_id = l.member_id
         INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
         INNER JOIN books b ON b.book_id = bc.book_id
         UNION ALL
         SELECT
           'loan_returned' AS activity_type,
           l.return_date AS activity_at,
           CONCAT(u.full_name, ' returned ', b.title) AS description
         FROM loans l
         INNER JOIN users u ON u.user_id = l.member_id
         INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
         INNER JOIN books b ON b.book_id = bc.book_id
         WHERE l.return_date IS NOT NULL
         UNION ALL
         SELECT
           'reservation' AS activity_type,
           r.reservation_date AS activity_at,
           CONCAT(u.full_name, ' reserved ', b.title) AS description
         FROM reservations r
         INNER JOIN users u ON u.user_id = r.member_id
         INNER JOIN books b ON b.book_id = r.book_id
         UNION ALL
         SELECT
           'fine' AS activity_type,
           f.fine_date AS activity_at,
           CONCAT('Fine recorded for ', u.full_name, ' — ', b.title) AS description
         FROM fines f
         INNER JOIN loans l ON l.loan_id = f.loan_id
         INNER JOIN users u ON u.user_id = l.member_id
         INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
         INNER JOIN books b ON b.book_id = bc.book_id
       ) recent
       ORDER BY activity_at DESC
       LIMIT 8`
    );

    return res.status(200).json({
      status: 'ok',
      stats: rawStats,
      recent_activity: recentActivity
    });
  } catch (error) {
    console.error(`Dashboard statistics query failed (${error.code || 'UNKNOWN_ERROR'})`);
    return res.status(503).json({
      status: 'error',
      message: 'Dashboard statistics are temporarily unavailable'
    });
  }
}

module.exports = {
  getDashboardStats
};
