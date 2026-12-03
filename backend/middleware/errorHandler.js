function notFoundHandler(req, res) {
  return res.status(404).json({
    status: 'error',
    message: 'Route not found'
  });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid JSON request body'
    });
  }

  console.error('Unhandled API error:', error.message);
  return res.status(500).json({
    status: 'error',
    message: 'Internal server error'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
