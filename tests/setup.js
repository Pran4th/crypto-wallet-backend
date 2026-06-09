const prisma = require('../src/config/prisma');

beforeEach(async () => {
  await prisma.transfer.deleteMany();
  await prisma.deposit.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});
