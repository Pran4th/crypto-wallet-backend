const bcrypt = require('bcrypt');
const { Prisma } = require('@prisma/client');
const prisma = require('../config/prisma');
const env = require('../config/env');
const userRepository = require('../repositories/userRepository');
const AppError = require('../utils/appError');
const { signToken } = require('../utils/jwt');

async function register(email, password) {
  const normalizedEmail = email.toLowerCase();
  const existing = await userRepository.findByEmail(normalizedEmail);

  if (existing) {
    throw new AppError(409, 'User already exists');
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);

  try {
    const user = await prisma.$transaction((tx) => {
      return userRepository.createWithWallet({
        email: normalizedEmail,
        passwordHash
      }, tx);
    });

    return {
      id: user.id,
      email: user.email
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'User already exists');
    }
    throw error;
  }
}

async function login(email, password) {
  const user = await userRepository.findByEmail(email.toLowerCase());

  if (!user) {
    throw new AppError(401, 'Invalid credentials');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError(401, 'Invalid credentials');
  }

  return signToken(user);
}

module.exports = {
  register,
  login
};
