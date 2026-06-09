const { validationResult } = require('express-validator');
const AppError = require('../utils/appError');

function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const first = result.array({ onlyFirstError: true })[0];
  const statusCode = first.msg === 'Invalid amount' ? 422 : 400;
  return next(new AppError(statusCode, first.msg));
}

module.exports = validate;
