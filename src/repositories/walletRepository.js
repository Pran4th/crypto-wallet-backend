const prisma = require('../config/prisma');

function findByUserId(userId, client = prisma) {
  return client.wallet.findUnique({ where: { userId } });
}

function findById(id, client = prisma) {
  return client.wallet.findUnique({ where: { id } });
}

function findByUserEmail(email, client = prisma) {
  return client.wallet.findFirst({
    where: {
      user: {
        email
      }
    }
  });
}

module.exports = {
  findByUserId,
  findById,
  findByUserEmail
};
