const walletService = require('../services/walletService');
const depositService = require('../services/depositService');

async function getWallet(req, res) {
  const wallet = await walletService.getWallet(req.user.id);
  return res.status(200).json(wallet);
}

async function createDeposit(req, res) {
  const result = await depositService.recordDeposit(req.user.id, req.body);
  return res.status(201).json(result);
}

module.exports = {
  getWallet,
  createDeposit
};
