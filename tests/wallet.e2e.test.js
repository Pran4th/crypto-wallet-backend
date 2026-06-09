const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

async function register(email = 'user@test.com', password = 'password123') {
  return request(app).post('/auth/register').send({ email, password });
}

async function login(email = 'user@test.com', password = 'password123') {
  const response = await request(app).post('/auth/login').send({ email, password });
  return response.body.token;
}

async function authHeader(email = 'user@test.com') {
  await register(email);
  const token = await login(email);
  return `Bearer ${token}`;
}

async function deposit(token, txHash = 'abc123', amount = '100.00') {
  return request(app)
    .post('/wallet/deposits')
    .set('Authorization', token)
    .send({ txHash, assetSymbol: 'USDC', amount });
}

describe('auth', () => {
  test('registration success creates a wallet', async () => {
    const response = await register();

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('user@test.com');
    expect(response.body.user.id).toEqual(expect.any(String));

    const wallet = await prisma.wallet.findFirst({
      where: { user: { email: 'user@test.com' } }
    });

    expect(wallet.assetSymbol).toBe('USDC');
    expect(wallet.balance.toFixed(2)).toBe('0.00');
  });

  test('duplicate registration', async () => {
    await register();
    const response = await register();

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'User already exists' });
  });

  test('login success', async () => {
    await register();
    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'user@test.com', password: 'password123' });

    expect(response.status).toBe(200);
    expect(response.body.token).toEqual(expect.any(String));
  });

  test('login failure', async () => {
    await register();
    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'user@test.com', password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: 'Invalid credentials' });
  });
});

describe('wallet', () => {
  test('wallet retrieval', async () => {
    const token = await authHeader();
    const response = await request(app).get('/wallet').set('Authorization', token);

    expect(response.status).toBe(200);
    expect(response.body.assetSymbol).toBe('USDC');
    expect(response.body.balance).toBe('0.00');
  });

  test('unauthorized wallet retrieval', async () => {
    const response = await request(app).get('/wallet');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: 'Unauthorized' });
  });
});

describe('deposits', () => {
  test('deposit success and persistence verification', async () => {
    const token = await authHeader();
    const response = await deposit(token);

    expect(response.status).toBe(201);
    expect(response.body.deposit.txHash).toBe('abc123');
    expect(response.body.deposit.amount).toBe('100.00');
    expect(response.body.wallet.balance).toBe('100.00');

    const wallet = await prisma.wallet.findFirst();
    expect(wallet.balance.toFixed(2)).toBe('100.00');
  });

  test('duplicate txHash is idempotent and does not credit twice', async () => {
    const token = await authHeader();

    await deposit(token, 'same-tx', '100.00');
    const duplicate = await deposit(token, 'same-tx', '100.00');

    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toEqual({ error: 'Duplicate transaction hash' });

    const wallet = await prisma.wallet.findFirst();
    expect(wallet.balance.toFixed(2)).toBe('100.00');
  });

  test('unsupported asset', async () => {
    const token = await authHeader();
    const response = await request(app)
      .post('/wallet/deposits')
      .set('Authorization', token)
      .send({ txHash: 'eth-tx', assetSymbol: 'ETH', amount: '10.00' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Unsupported asset' });
  });

  test('invalid amount', async () => {
    const token = await authHeader();
    const response = await request(app)
      .post('/wallet/deposits')
      .set('Authorization', token)
      .send({ txHash: 'bad-amount', assetSymbol: 'USDC', amount: '-1.00' });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({ error: 'Invalid amount' });
  });
});

describe('transfers', () => {
  test('transfer by email', async () => {
    const sender = await authHeader('sender@test.com');
    await authHeader('recipient@test.com');
    await deposit(sender, 'fund-sender', '100.00');

    const response = await request(app)
      .post('/transfers')
      .set('Authorization', sender)
      .send({ recipientEmail: 'recipient@test.com', amount: '25.00' });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('completed');
    expect(response.body.amount).toBe('25.00');

    const senderWallet = await prisma.wallet.findFirst({ where: { user: { email: 'sender@test.com' } } });
    const recipientWallet = await prisma.wallet.findFirst({ where: { user: { email: 'recipient@test.com' } } });
    expect(senderWallet.balance.toFixed(2)).toBe('75.00');
    expect(recipientWallet.balance.toFixed(2)).toBe('25.00');
  });

  test('transfer by wallet id', async () => {
    const sender = await authHeader('sender@test.com');
    await authHeader('recipient@test.com');
    await deposit(sender, 'fund-sender', '50.00');

    const recipientWallet = await prisma.wallet.findFirst({ where: { user: { email: 'recipient@test.com' } } });
    const response = await request(app)
      .post('/transfers')
      .set('Authorization', sender)
      .send({ recipientWalletId: recipientWallet.id, amount: '10.00' });

    expect(response.status).toBe(201);
    expect(response.body.recipientWalletId).toBe(recipientWallet.id);
  });

  test('self transfer', async () => {
    const token = await authHeader();
    await deposit(token);
    const wallet = await prisma.wallet.findFirst();

    const response = await request(app)
      .post('/transfers')
      .set('Authorization', token)
      .send({ recipientWalletId: wallet.id, amount: '1.00' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Self transfer not allowed' });
  });

  test('insufficient funds and ledger integrity path', async () => {
    const sender = await authHeader('sender@test.com');
    await authHeader('recipient@test.com');

    const response = await request(app)
      .post('/transfers')
      .set('Authorization', sender)
      .send({ recipientEmail: 'recipient@test.com', amount: '25.00' });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({ error: 'Insufficient funds' });

    const wallets = await prisma.wallet.findMany({ orderBy: { createdAt: 'asc' } });
    expect(wallets[0].balance.toFixed(2)).toBe('0.00');
    expect(wallets[1].balance.toFixed(2)).toBe('0.00');
    expect(await prisma.transfer.count()).toBe(0);
  });

  test('invalid amount', async () => {
    const sender = await authHeader('sender@test.com');
    await authHeader('recipient@test.com');

    const response = await request(app)
      .post('/transfers')
      .set('Authorization', sender)
      .send({ recipientEmail: 'recipient@test.com', amount: '0' });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({ error: 'Invalid amount' });
  });

  test('transfer history visibility', async () => {
    const sender = await authHeader('sender@test.com');
    const recipient = await authHeader('recipient@test.com');
    const outsider = await authHeader('outsider@test.com');
    await deposit(sender, 'history-fund', '100.00');

    await request(app)
      .post('/transfers')
      .set('Authorization', sender)
      .send({ recipientEmail: 'recipient@test.com', amount: '25.00' });

    const senderHistory = await request(app).get('/transfers').set('Authorization', sender);
    const recipientHistory = await request(app).get('/transfers').set('Authorization', recipient);
    const outsiderHistory = await request(app).get('/transfers').set('Authorization', outsider);

    expect(senderHistory.status).toBe(200);
    expect(senderHistory.body.transfers).toHaveLength(1);
    expect(recipientHistory.body.transfers).toHaveLength(1);
    expect(outsiderHistory.body.transfers).toHaveLength(0);
  });

  test('unauthorized transfers', async () => {
    const listResponse = await request(app).get('/transfers');
    const createResponse = await request(app).post('/transfers').send({ amount: '1.00' });

    expect(listResponse.status).toBe(401);
    expect(listResponse.body).toEqual({ error: 'Unauthorized' });
    expect(createResponse.status).toBe(401);
    expect(createResponse.body).toEqual({ error: 'Unauthorized' });
  });
});

describe('gateway scenarios', () => {
  test('gateway happy path', async () => {
    await register('alice@test.com');
    await register('bob@test.com');
    const alice = await login('alice@test.com');

    const depositResponse = await request(app)
      .post('/wallet/deposits')
      .set('Authorization', `Bearer ${alice}`)
      .send({ txHash: 'gateway-happy', assetSymbol: 'USDC', amount: '100.00' });

    const transferResponse = await request(app)
      .post('/transfers')
      .set('Authorization', `Bearer ${alice}`)
      .send({ recipientEmail: 'bob@test.com', amount: '25.00' });

    const walletResponse = await request(app)
      .get('/wallet')
      .set('Authorization', `Bearer ${alice}`);

    expect(depositResponse.status).toBe(201);
    expect(transferResponse.status).toBe(201);
    expect(walletResponse.body.balance).toBe('75.00');
  });

  test('gateway validation path', async () => {
    const token = await authHeader();

    const depositResponse = await request(app)
      .post('/wallet/deposits')
      .set('Authorization', token)
      .send({ txHash: '', assetSymbol: 'BTC', amount: 'abc' });

    expect(depositResponse.status).toBe(400);
    expect(depositResponse.body.error).toBe('Invalid transaction hash');
  });
});
