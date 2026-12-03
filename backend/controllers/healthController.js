const pool = require('../config/db');

function getHealth(req, res) {
  return res.status(200).json({
    status: 'ok',
    message: 'Library Management System API is running'
  });
}

async function getDatabaseHealth(req, res) {
  try {
    await pool.query('SELECT 1');
    return res.status(200).json({
      status: 'ok',
      database: 'connected',
      message: 'MySQL connection successful'
    });
  } catch (error) {
    console.error(`MySQL health check failed (${error.code || 'UNKNOWN_ERROR'})`);
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: 'Unable to connect to the database'
    });
  }
}

module.exports = {
  getHealth,
  getDatabaseHealth
};
