const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const jwtSecret = require('../config/auth');

const allowedRoles = new Set(['admin', 'librarian', 'member']);

function unauthorized(res) {
  return res.status(401).json({
    status: 'error',
    message: 'Authentication required'
  });
}

async function authenticateToken(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);

  if (!match) {
    return unauthorized(res);
  }

  let payload;
  try {
    payload = jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] });
  } catch (error) {
    return unauthorized(res);
  }

  const userId = Number(payload.user_id);
  if (
    !Number.isSafeInteger(userId)
    || userId < 1
    || !allowedRoles.has(payload.role)
  ) {
    return unauthorized(res);
  }

  let rows;
  try {
    [rows] = await pool.execute(
      `SELECT user_id, full_name, email, phone, role, member_type, is_active
       FROM users
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );
  } catch (error) {
    console.error(`Token account lookup failed (${error.code || 'UNKNOWN_ERROR'})`);
    return res.status(503).json({
      status: 'error',
      message: 'Authentication service is temporarily unavailable'
    });
  }

  const user = rows[0];
  if (!user || !user.is_active || user.role !== payload.role) {
    return unauthorized(res);
  }

  req.auth = {
    user_id: user.user_id,
    role: user.role
  };
  req.user = user;
  return next();
}

function authorizeRoles(...roles) {
  const permittedRoles = new Set(roles);

  return function roleAuthorization(req, res, next) {
    if (!req.auth) {
      return unauthorized(res);
    }

    if (!permittedRoles.has(req.auth.role)) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to access this resource'
      });
    }

    return next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles,
  requireAdmin: authorizeRoles('admin'),
  requireLibrarian: authorizeRoles('librarian'),
  requireMember: authorizeRoles('member')
};
