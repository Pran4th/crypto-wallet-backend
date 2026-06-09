require('dotenv').config();

const env = {
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'development-only-secret',
  port: Number(process.env.PORT || 3000),
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),
  nodeEnv: process.env.NODE_ENV || 'development'
};

if (!env.databaseUrl && env.nodeEnv !== 'test') {
  throw new Error('DATABASE_URL is required');
}

module.exports = env;
