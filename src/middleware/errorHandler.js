const { Prisma } = require('@prisma/client');

function errorHandler(error, _req, res, _next) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Resource already exists' });
    }

    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Resource not found' });
    }
  }

  console.error(error);
  return res.status(500).json({ error: 'Internal server error' });
}

module.exports = errorHandler;
