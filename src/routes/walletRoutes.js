const express = require('express');
const { body } = require('express-validator');
const walletController = require('../controllers/walletController');
const authenticate = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { parsePositiveAmount } = require('../utils/money');

const router = express.Router();

router.get('/', authenticate, asyncHandler(walletController.getWallet));

router.post(
  '/deposits',
  authenticate,
  [
    body('txHash').isString().trim().notEmpty().withMessage('Invalid transaction hash'),
    body('assetSymbol').isString().trim().equals('USDC').withMessage('Unsupported asset'),
    body('amount')
      .customSanitizer((value) => parsePositiveAmount(value))
      .custom((value) => value !== null)
      .withMessage('Invalid amount')
  ],
  validate,
  asyncHandler(walletController.createDeposit)
);

module.exports = router;
