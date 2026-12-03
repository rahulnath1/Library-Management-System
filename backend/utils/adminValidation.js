class InputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InputError';
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function positiveId(value, label) {
  const text = String(value);
  if (!/^\d+$/.test(text)) {
    throw new InputError(`${label} must be a positive integer.`);
  }

  const id = Number(text);
  if (!Number.isSafeInteger(id) || id < 1 || id > 4294967295) {
    throw new InputError(`${label} must be a positive integer.`);
  }

  return id;
}

function optionalId(value, label) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  return positiveId(value, label);
}

function requiredText(value, label, maxLength) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new InputError(`${label} is required.`);
  }

  const result = value.trim();
  if (result.length > maxLength) {
    throw new InputError(`${label} must be ${maxLength} characters or fewer.`);
  }
  return result;
}

function optionalText(value, label, maxLength) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string') {
    throw new InputError(`${label} must be text.`);
  }

  const result = value.trim();
  if (result.length === 0) {
    return null;
  }
  if (result.length > maxLength) {
    throw new InputError(`${label} must be ${maxLength} characters or fewer.`);
  }
  return result;
}

function pagination(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const pageSize = query.limit === undefined ? 10 : Number(query.limit);

  if (!Number.isInteger(page) || page < 1) {
    throw new InputError('Page must be a positive integer.');
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new InputError('Page size must be between 1 and 100.');
  }
  const offset = (page - 1) * pageSize;
  if (!Number.isSafeInteger(offset)) {
    throw new InputError('Page number is too large.');
  }

  return {
    page,
    pageSize,
    offset
  };
}

function searchText(value, maxLength) {
  if (value === undefined || value === '') {
    return '';
  }
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    throw new InputError(`Search text must be ${maxLength} characters or fewer.`);
  }
  return value.trim();
}

function sendInputError(res, error) {
  if (!(error instanceof InputError)) {
    return false;
  }

  res.status(400).json({
    status: 'error',
    message: error.message
  });
  return true;
}

function sendDatabaseError(res, error, message, duplicateMessage) {
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      status: 'error',
      message: duplicateMessage || 'A record with the same unique value already exists.'
    });
  }

  if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
    return res.status(409).json({
      status: 'error',
      message: 'This record cannot be removed because other records depend on it.'
    });
  }

  if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_NO_REFERENCED_ROW') {
    return res.status(400).json({
      status: 'error',
      message: 'One or more selected records do not exist.'
    });
  }

  console.error(`Admin database operation failed (${error.code || 'UNKNOWN_ERROR'})`);
  return res.status(503).json({
    status: 'error',
    message
  });
}

module.exports = {
  InputError,
  isRecord,
  optionalId,
  optionalText,
  pagination,
  positiveId,
  requiredText,
  searchText,
  sendDatabaseError,
  sendInputError
};
