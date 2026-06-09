const prisma = require('../config/prisma');

function findByEmail(email, client = prisma) {
  return client.user.findUnique({ where: { email } });
}

function findById(id, client = prisma) {
  return client.user.findUnique({ where: { id } });
}

function createWithWallet(data, client = prisma) {
  return client.user.create({
    data: {
      email: data.email,
      passwordHash: data.passwordHash,
      wallet: {
        create: {
          assetSymbol: 'USDC',
          balance: '0'
        }
      }
    },
    include: {
      wallet: true
    }
  });
}

module.exports = {
  findByEmail,
  findById,
  createWithWallet
};
