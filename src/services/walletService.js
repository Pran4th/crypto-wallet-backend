const walletRepository = require('../repositories/walletRepository');
const AppError = require('../utils/appError');
const { formatMoney } = require('../utils/money');

function serializeWallet(wallet) {
  return {
    id: wallet.id,
    userId: wallet.userId,
    assetSymbol: wallet.assetSymbol,
    balance: formatMoney(wallet.balance)
  };
}

async function getWallet(userId) {
  const wallet = await walletRepository.findByUserId(userId);
  if (!wallet) {
    throw new AppError(404, 'Wallet not found');
  }

  return serializeWallet(wallet);
}

module.exports = {
  getWallet,
  serializeWallet
};
