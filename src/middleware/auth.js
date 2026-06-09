const AppError = require('../utils/appError');
const { verifyToken } = require('../utils/jwt');

function authenticate(req, _res, next) {
  const header = req.get('authorization');

  if (!header || !header.startsWith('Bearer ')) {
    return next(new AppError(401, 'Unauthorized'));
  }

  const token = header.slice('Bearer '.length).trim();

  try {
    const payload = verifyToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email
    };
    return next();
  } catch {
    return next(new AppError(401, 'Unauthorized'));
  }
}

module.exports = authenticate;
