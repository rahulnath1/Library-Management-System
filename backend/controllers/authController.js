const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const jwtSecret = require('../config/auth');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const jwtOptions = {
  algorithm: 'HS256',
  expiresIn: '1h'
};

async function login(req, res) {
  const { email, password } = req.body || {};

  if (
    typeof email !== 'string'
    || email.length > 254
    || !emailPattern.test(email.trim())
    || typeof password !== 'string'
    || password.length === 0
    || Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      status: 'error',
      message: 'A valid email and password are required'
    });
  }

  let rows;
  try {
    [rows] = await pool.execute(
      `SELECT user_id, full_name, email, phone, role, member_type, is_active, password_hash
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email.trim()]
    );
  } catch (error) {
    console.error(`Login database query failed (${error.code || 'UNKNOWN_ERROR'})`);
    return res.status(503).json({
      status: 'error',
      message: 'Authentication service is temporarily unavailable'
    });
  }

  const user = rows[0];
  if (!user || !user.is_active || !user.password_hash) {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid email or password'
    });
  }

  let passwordMatches;
  try {
    passwordMatches = await bcrypt.compare(password, user.password_hash);
  } catch (error) {
    console.error('Password verification failed');
    return res.status(500).json({
      status: 'error',
      message: 'Unable to process the login request'
    });
  }

  if (!passwordMatches) {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid email or password'
    });
  }

  const token = jwt.sign(
    { user_id: user.user_id, role: user.role },
    jwtSecret,
    jwtOptions
  );

  return res.status(200).json({
    status: 'ok',
    token,
    user: {
      user_id: user.user_id,
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      member_type: user.member_type
    }
  });
}

function getCurrentUser(req, res) {
  const {
    user_id,
    full_name,
    email,
    phone,
    role,
    member_type
  } = req.user;

  return res.status(200).json({
    status: 'ok',
    user: {
      user_id,
      full_name,
      email,
      phone,
      role,
      member_type
    }
  });
}

module.exports = {
  login,
  getCurrentUser
};
