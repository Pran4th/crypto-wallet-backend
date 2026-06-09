const { Prisma } = require('@prisma/client');
const prisma = require('../config/prisma');
const depositRepository = require('../repositories/depositRepository');
const walletRepository = require('../repositories/walletRepository');
const AppError = require('../utils/appError');
const { formatMoney } = require('../utils/money');

async function recordDeposit(userId, payload) {
  if (payload.assetSymbol !== 'USDC') {
    throw new AppError(400, 'Unsupported asset');
  }

  const amount = payload.amount;

  try {
    return await prisma.$transaction(async (tx) => {
      const wallet = await walletRepository.findByUserId(userId, tx);
      if (!wallet) {
        throw new AppError(404, 'Wallet not found');
      }

      const deposit = await depositRepository.create({
        walletId: wallet.id,
        txHash: payload.txHash,
        assetSymbol: payload.assetSymbol,
        amount
      }, tx);

      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          balance: {
            increment: amount
          }
        }
      });

      return {
        deposit: {
          id: deposit.id,
          txHash: deposit.txHash,
          amount: formatMoney(deposit.amount)
        },
        wallet: {
          balance: formatMoney(updatedWallet.balance)
        }
      };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'Duplicate transaction hash');
    }
    throw error;
  }
}

module.exports = {
  recordDeposit
};
