const prisma = require('../config/prisma');
const walletRepository = require('../repositories/walletRepository');
const transferRepository = require('../repositories/transferRepository');
const AppError = require('../utils/appError');
const { formatMoney } = require('../utils/money');

function serializeTransfer(transfer) {
  return {
    id: transfer.id,
    amount: formatMoney(transfer.amount),
    status: transfer.status,
    senderWalletId: transfer.senderWalletId,
    recipientWalletId: transfer.recipientWalletId,
    createdAt: transfer.createdAt.toISOString()
  };
}

async function resolveRecipient(payload, tx) {
  if (payload.recipientEmail) {
    return walletRepository.findByUserEmail(payload.recipientEmail.toLowerCase(), tx);
  }

  return walletRepository.findById(payload.recipientWalletId, tx);
}

async function createTransfer(userId, payload) {
  return prisma.$transaction(async (tx) => {
    const senderWallet = await walletRepository.findByUserId(userId, tx);
    if (!senderWallet) {
      throw new AppError(404, 'Wallet not found');
    }

    const recipientWallet = await resolveRecipient(payload, tx);
    if (!recipientWallet) {
      throw new AppError(404, 'Recipient not found');
    }

    if (senderWallet.id === recipientWallet.id) {
      throw new AppError(400, 'Self transfer not allowed');
    }

    const senderUpdate = await tx.wallet.updateMany({
      where: {
        id: senderWallet.id,
        balance: {
          gte: payload.amount
        }
      },
      data: {
        balance: {
          decrement: payload.amount
        }
      }
    });

    if (senderUpdate.count !== 1) {
      throw new AppError(422, 'Insufficient funds');
    }

    await tx.wallet.update({
      where: { id: recipientWallet.id },
      data: {
        balance: {
          increment: payload.amount
        }
      }
    });

    const transfer = await transferRepository.create({
      senderWalletId: senderWallet.id,
      recipientWalletId: recipientWallet.id,
      amount: payload.amount,
      status: 'completed'
    }, tx);

    return {
      transfer: {
        id: transfer.id
      },
      status: transfer.status,
      amount: formatMoney(transfer.amount),
      senderWalletId: transfer.senderWalletId,
      recipientWalletId: transfer.recipientWalletId
    };
  });
}

async function listTransfers(userId) {
  const wallet = await walletRepository.findByUserId(userId);
  if (!wallet) {
    throw new AppError(404, 'Wallet not found');
  }

  const transfers = await transferRepository.findForWallet(wallet.id);
  return transfers.map(serializeTransfer);
}

module.exports = {
  createTransfer,
  listTransfers
};
