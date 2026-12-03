const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const {
  InputError,
  isRecord,
  optionalText,
  pagination,
  positiveId,
  requiredText,
  searchText,
  sendDatabaseError,
  sendInputError
} = require('../utils/adminValidation');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USER_FIELDS = `user_id, full_name, email, phone, role, member_type, is_active, created_at`;

function parseUserFields(body, role, isCreate) {
  if (!isRecord(body)) {
    throw new InputError('A user object is required.');
  }
  if (Object.prototype.hasOwnProperty.call(body, 'role') && !isCreate) {
    throw new InputError('Changing a user role is not supported.');
  }

  const fullName = requiredText(body.full_name, 'Name', 100);
  const email = requiredText(body.email, 'Email', 150);
  if (!EMAIL_PATTERN.test(email)) {
    throw new InputError('Enter a valid email address.');
  }
  const phone = optionalText(body.phone, 'Phone number', 15);
  let memberType = null;

  if (role === 'member') {
    memberType = body.member_type;
    if (!['student', 'faculty'].includes(memberType)) {
      throw new InputError('Member type must be student or faculty.');
    }
  } else if (body.member_type !== undefined && body.member_type !== null && body.member_type !== '') {
    throw new InputError('Librarian accounts do not have a member type.');
  }

  return { fullName, email, phone, memberType };
}

async function listUsers(req, res) {
  try {
    const { page, pageSize, offset } = pagination(req.query);
    const search = searchText(req.query.search, 100);
    const role = req.query.role || '';
    if (role && !['admin', 'librarian', 'member'].includes(role)) {
      throw new InputError('Role filter is invalid.');
    }
    const pattern = `%${search}%`;
    const values = [search, pattern, pattern, role, role];
    const where = `WHERE (? = '' OR full_name LIKE ? OR email LIKE ?)
                   AND (? = '' OR role = ?)`;
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM users ${where}`,
      values
    );
    const [users] = await pool.execute(
      `SELECT ${USER_FIELDS}
       FROM users
       ${where}
       ORDER BY created_at DESC, user_id DESC
       LIMIT ? OFFSET ?`,
      [...values, pageSize, offset]
    );
    const total = Number(countRows[0].total);

    return res.status(200).json({
      status: 'ok',
      data: users,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'Users are temporarily unavailable.');
  }
}

async function getUser(req, res) {
  try {
    const userId = positiveId(req.params.id, 'User ID');
    const [users] = await pool.execute(
      `SELECT ${USER_FIELDS} FROM users WHERE user_id = ? LIMIT 1`,
      [userId]
    );
    if (users.length === 0) {
      return res.status(404).json({ status: 'error', message: 'User not found.' });
    }
    return res.status(200).json({ status: 'ok', data: users[0] });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'User details are temporarily unavailable.');
  }
}

async function createUser(req, res) {
  try {
    if (!isRecord(req.body)) {
      throw new InputError('A user object is required.');
    }
    const role = req.body.role;
    if (!['librarian', 'member'].includes(role)) {
      throw new InputError('Only librarian and member accounts can be created here.');
    }
    const fields = parseUserFields(req.body, role, true);
    const password = req.body.password;
    if (
      typeof password !== 'string'
      || Array.from(password).length < 8
      || Buffer.byteLength(password, 'utf8') > 72
    ) {
      throw new InputError('Password must contain at least 8 characters and no more than 72 UTF-8 bytes.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      `INSERT INTO users (full_name, email, phone, role, member_type, password_hash)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [fields.fullName, fields.email, fields.phone, role, fields.memberType, passwordHash]
    );
    const [users] = await pool.execute(
      `SELECT ${USER_FIELDS} FROM users WHERE user_id = ? LIMIT 1`,
      [result.insertId]
    );

    return res.status(201).json({ status: 'ok', data: users[0] });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    if (error.code === 'ER_BAD_FIELD_ERROR') {
      return res.status(503).json({
        status: 'error',
        message: 'The authentication database migration must be applied before creating users.'
      });
    }
    return sendDatabaseError(res, error, 'The user could not be created.', 'That email address is already registered.');
  }
}

async function updateUser(req, res) {
  try {
    const userId = positiveId(req.params.id, 'User ID');
    if (!isRecord(req.body)) {
      throw new InputError('A user object is required.');
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'password')) {
      throw new InputError('Password changes are not supported in this form.');
    }

    const [existingUsers] = await pool.execute(
      'SELECT user_id, role, member_type FROM users WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (existingUsers.length === 0) {
      return res.status(404).json({ status: 'error', message: 'User not found.' });
    }

    const existing = existingUsers[0];
    const fields = parseUserFields(req.body, existing.role, false);
    if (
      existing.role === 'member'
      && req.body.member_type === undefined
    ) {
      fields.memberType = existing.member_type;
    }
    await pool.execute(
      `UPDATE users
       SET full_name = ?, email = ?, phone = ?, member_type = ?
       WHERE user_id = ?`,
      [fields.fullName, fields.email, fields.phone, fields.memberType, userId]
    );
    const [users] = await pool.execute(
      `SELECT ${USER_FIELDS} FROM users WHERE user_id = ? LIMIT 1`,
      [userId]
    );

    return res.status(200).json({ status: 'ok', data: users[0] });
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'The user could not be updated.', 'That email address is already registered.');
  }
}

async function deleteUser(req, res) {
  try {
    const userId = positiveId(req.params.id, 'User ID');
    if (userId === Number(req.auth.user_id)) {
      return res.status(409).json({
        status: 'error',
        message: 'You cannot delete the account currently in use.'
      });
    }

    const result = await pool.getConnection();
    try {
      await result.beginTransaction();
      const [users] = await result.execute(
        'SELECT user_id, role FROM users WHERE user_id = ? FOR UPDATE',
        [userId]
      );
      if (users.length === 0) {
        await result.rollback();
        return res.status(404).json({ status: 'error', message: 'User not found.' });
      }

      if (users[0].role === 'admin') {
        const [admins] = await result.execute(
          `SELECT COUNT(*) AS active_admins
           FROM users
           WHERE role = 'admin' AND is_active = TRUE AND user_id <> ?`,
          [userId]
        );
        if (Number(admins[0].active_admins) === 0) {
          await result.rollback();
          return res.status(409).json({
            status: 'error',
            message: 'The last active admin account cannot be deleted.'
          });
        }
      }

      const [links] = await result.execute(
        `SELECT
           (SELECT COUNT(*) FROM loans WHERE member_id = ? OR issued_by = ?) AS loan_count,
           (SELECT COUNT(*) FROM reservations WHERE member_id = ?) AS reservation_count`,
        [userId, userId, userId]
      );
      if (Number(links[0].loan_count) > 0 || Number(links[0].reservation_count) > 0) {
        await result.rollback();
        return res.status(409).json({
          status: 'error',
          message: 'This user cannot be deleted because loan or reservation history refers to the account.'
        });
      }

      await result.execute('DELETE FROM users WHERE user_id = ?', [userId]);
      await result.commit();
      return res.status(200).json({ status: 'ok', message: 'User deleted.' });
    } catch (error) {
      try {
        await result.rollback();
      } catch (rollbackError) {
        console.error(`User deletion rollback failed (${rollbackError.code || 'UNKNOWN_ERROR'})`);
      }
      throw error;
    } finally {
      result.release();
    }
  } catch (error) {
    if (sendInputError(res, error)) {
      return;
    }
    return sendDatabaseError(res, error, 'The user could not be deleted.');
  }
}

module.exports = {
  createUser,
  deleteUser,
  getUser,
  listUsers,
  updateUser
};
