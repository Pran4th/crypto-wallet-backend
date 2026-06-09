const Decimal = require('decimal.js');

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

function parsePositiveAmount(value) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }

  const text = String(value).trim();
  if (!/^\d+(\.\d{1,8})?$/.test(text)) {
    return null;
  }

  const amount = new Decimal(text);
  if (!amount.isFinite() || amount.lte(0)) {
    return null;
  }

  return amount.toFixed(8);
}

function formatMoney(value) {
  return new Decimal(value).toFixed(2);
}

module.exports = {
  parsePositiveAmount,
  formatMoney
};
