const pool = require('../config/db');

async function withTransaction(work) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error(`Admin transaction rollback failed (${rollbackError.code || 'UNKNOWN_ERROR'})`);
    }
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  withTransaction
};
