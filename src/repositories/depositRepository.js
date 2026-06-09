const prisma = require('../config/prisma');

function findByTxHash(txHash, client = prisma) {
  return client.deposit.findUnique({ where: { txHash } });
}

function create(data, client = prisma) {
  return client.deposit.create({ data });
}

module.exports = {
  findByTxHash,
  create
};
