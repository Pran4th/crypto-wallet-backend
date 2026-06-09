const prisma = require('../config/prisma');

function create(data, client = prisma) {
  return client.transfer.create({ data });
}

function findForWallet(walletId, client = prisma) {
  return client.transfer.findMany({
    where: {
      OR: [
        { senderWalletId: walletId },
        { recipientWalletId: walletId }
      ]
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
}

module.exports = {
  create,
  findForWallet
};
