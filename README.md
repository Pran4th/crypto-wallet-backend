# Crypto Wallet Backend

## Overview

This project is a production-quality Node.js backend for a USDC wallet system. It supports user registration, JWT login, wallet retrieval, idempotent deposits, internal transfers, and transfer history.

## Architecture

The API is built with a clean service-layer structure:

- `src/controllers`: HTTP request and response mapping
- `src/services`: business rules and transaction orchestration
- `src/repositories`: Prisma database access
- `src/middleware`: authentication, validation, errors, and 404 handling
- `src/routes`: Express route definitions
- `src/utils`: JWT, money formatting, async helpers, and application errors
- `prisma`: schema and migration SQL
- `tests`: Jest and Supertest coverage

## Tech Stack

- Node.js 22+
- Express.js
- PostgreSQL
- Prisma ORM
- JWT authentication
- bcrypt password hashing
- Prisma Decimal and Decimal.js for money safety
- Jest and Supertest
- Docker and Docker Compose
- ESLint

## Installation

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev
```

## Environment Variables

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/crypto_wallet?schema=public"
JWT_SECRET="replace-with-a-long-random-secret"
PORT=3000
BCRYPT_ROUNDS=12
```

## Running Locally

Start PostgreSQL, configure `.env`, then run:

```bash
npm run dev
```

The API listens on `http://localhost:3000` by default.

## Docker Setup

Run the full stack with a single command:

```bash
docker compose up --build
```

The `app` service waits for PostgreSQL health checks, runs `prisma migrate deploy`, and starts the API.

## Running Migrations

Development:

```bash
npx prisma migrate dev
```

Production or Docker:

```bash
npx prisma migrate deploy
```

## Running Tests

Tests expect `DATABASE_URL` to point to a disposable PostgreSQL database:

```bash
npm run test
```

Each test clears `Transfer`, `Deposit`, `Wallet`, and `User` tables before running.

## API Documentation

### Health

```http
GET /health
```

Response:

```json
{ "status": "ok" }
```

### Register

```http
POST /auth/register
Content-Type: application/json
```

```json
{
  "email": "user@test.com",
  "password": "password123"
}
```

Success `201`:

```json
{
  "user": {
    "id": "uuid",
    "email": "user@test.com"
  }
}
```

Duplicate email `409`:

```json
{ "error": "User already exists" }
```

### Login

```http
POST /auth/login
Content-Type: application/json
```

```json
{
  "email": "user@test.com",
  "password": "password123"
}
```

Success `200`:

```json
{ "token": "jwt" }
```

Invalid credentials `401`:

```json
{ "error": "Invalid credentials" }
```

### Get Wallet

```http
GET /wallet
Authorization: Bearer <token>
```

Success `200`:

```json
{
  "id": "walletId",
  "userId": "userId",
  "assetSymbol": "USDC",
  "balance": "0.00"
}
```

### Record Deposit

```http
POST /wallet/deposits
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "txHash": "abc123",
  "assetSymbol": "USDC",
  "amount": "100.00"
}
```

Success `201`:

```json
{
  "deposit": {
    "id": "uuid",
    "txHash": "abc123",
    "amount": "100.00"
  },
  "wallet": {
    "balance": "100.00"
  }
}
```

Possible errors:

- `409`: `{ "error": "Duplicate transaction hash" }`
- `400`: `{ "error": "Unsupported asset" }`
- `422`: `{ "error": "Invalid amount" }`

### Create Transfer

```http
POST /transfers
Authorization: Bearer <token>
Content-Type: application/json
```

By email:

```json
{
  "recipientEmail": "other@test.com",
  "amount": "25.00"
}
```

By wallet ID:

```json
{
  "recipientWalletId": "wallet-id",
  "amount": "25.00"
}
```

Success `201`:

```json
{
  "transfer": {
    "id": "uuid"
  },
  "status": "completed",
  "amount": "25.00",
  "senderWalletId": "wallet1",
  "recipientWalletId": "wallet2"
}
```

Possible errors:

- `400`: `{ "error": "Self transfer not allowed" }`
- `422`: `{ "error": "Insufficient funds" }`
- `422`: `{ "error": "Invalid amount" }`
- `401`: `{ "error": "Unauthorized" }`

### Transfer History

```http
GET /transfers
Authorization: Bearer <token>
```

Success `200`:

```json
{
  "transfers": [
    {
      "id": "uuid",
      "amount": "25.00",
      "status": "completed",
      "senderWalletId": "wallet1",
      "recipientWalletId": "wallet2",
      "createdAt": "2026-06-09T00:00:00.000Z"
    }
  ]
}
```

## Design Decisions

- Each user gets one wallet during registration.
- Only `USDC` is supported.
- Passwords are hashed with bcrypt and never returned.
- Amounts are validated as decimal strings with up to 8 fractional digits.
- All returned money values are strings formatted to two decimal places for API compatibility.
- Controllers are intentionally thin; services hold business logic and repositories isolate Prisma calls.

## Ledger Integrity

Deposits and transfers execute inside Prisma transactions. Deposits create the unique `Deposit` row before incrementing balance, so a repeated `txHash` fails and cannot credit twice. Transfers atomically decrement the sender with a `balance >= amount` condition, increment the recipient, and create a completed transfer record. If any step fails, the database transaction rolls back and balances remain unchanged.

## Authentication

JWT Bearer tokens are required for wallet, deposit, and transfer endpoints. Missing, malformed, expired, or invalid tokens return:

```json
{ "error": "Unauthorized" }
```

## Assumptions

- This wallet service supports USDC only.
- Deposits are trusted once a unique transaction hash is submitted.
- Transfer status is `completed` because transfers are synchronous internal ledger movements.
- Tests run against a disposable PostgreSQL database.
