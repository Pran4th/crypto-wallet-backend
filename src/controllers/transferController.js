const transferService = require('../services/transferService');

async function createTransfer(req, res) {
  const transfer = await transferService.createTransfer(req.user.id, req.body);
  return res.status(201).json(transfer);
}

async function listTransfers(req, res) {
  const transfers = await transferService.listTransfers(req.user.id);
  return res.status(200).json({ transfers });
}

module.exports = {
  createTransfer,
  listTransfers
};
