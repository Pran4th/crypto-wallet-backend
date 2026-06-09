const express = require('express');
const { body, oneOf } = require('express-validator');
const transferController = require('../controllers/transferController');
const authenticate = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { parsePositiveAmount } = require('../utils/money');

const router = express.Router();

router.post(
  '/',
  authenticate,
  [
    oneOf(
      [
        body('recipientEmail').exists().isEmail().withMessage('Invalid recipient email').normalizeEmail(),
        body('recipientWalletId').exists().isUUID().withMessage('Invalid recipient wallet id')
      ],
      { message: 'Recipient is required' }
    ),
    body('amount')
      .customSanitizer((value) => parsePositiveAmount(value))
      .custom((value) => value !== null)
      .withMessage('Invalid amount')
  ],
  validate,
  asyncHandler(transferController.createTransfer)
);

router.get('/', authenticate, asyncHandler(transferController.listTransfers));

module.exports = router;
