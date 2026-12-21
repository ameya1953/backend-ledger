# Backend Ledger

A Node.js and Express API for user accounts and transfers recorded as immutable debit and credit ledger entries.

![Node.js](https://img.shields.io/badge/Node.js-CommonJS-green) ![Express](https://img.shields.io/badge/Express-5.x-black) ![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-green)

## About

Backend Ledger provides a small banking-style API. Users register and create accounts; transfers are represented by transaction documents and corresponding ledger entries. An account balance is calculated from its ledger history as total credits minus total debits. This is a ledger-backed balance, rather than a stored mutable balance field.

## Features

- Register, log in, and log out with JWT tokens.
- Create accounts and read the authenticated user's accounts and balances.
- Transfer funds between active accounts with an idempotency key.
- Store debit and credit entries in MongoDB transactions.
- Send registration and transfer emails through Gmail OAuth2 using Nodemailer.
- Expire blacklisted tokens after three days.

## Tech stack

| Technology | Purpose |
|---|---|
| Node.js (version not specified) | JavaScript runtime |
| Express `^5.2.1` | HTTP API |
| MongoDB / Mongoose `^9.6.3` | Document database and schemas |
| jsonwebtoken `^9.0.3` | JWT creation and verification |
| bcryptjs `^3.0.3` | Password hashing and comparison |
| cookie-parser `^1.4.7` | Read the token cookie |
| dotenv `^17.4.2` | Load environment variables |
| Nodemailer `^8.0.9` | Email notifications |
| nodemon (via `npx`, version not pinned) | Development server reload |

## Architecture overview

Express parses JSON and cookies, mounts route modules, and routes protected calls through JWT middleware. Controllers perform Mongoose reads and writes. The account model aggregates ledger entries to calculate balances. Transfer writes use a MongoDB session transaction; notification email is sent afterward.

```mermaid
flowchart LR
  Client --> Express[Express app / routes]
  Express --> Auth[JWT middleware]
  Auth --> Controllers
  Controllers --> Models[Mongoose models]
  Models --> MongoDB[(MongoDB)]
  Controllers --> Email[Nodemailer / Gmail OAuth2]
```

## Project structure

```text
.
├── package.json                 # Dependencies and npm scripts
├── package-lock.json            # Locked dependency tree
├── server.js                    # Loads dotenv, connects MongoDB, listens on port 3000
└── src/
    ├── app.js                   # Express app, parsers, root response, route mounts
    ├── config/
    │   └── db.js                # Mongoose connection
    ├── controllers/
    │   ├── account.controller.js      # Account creation, listing, balance
    │   ├── auth.controller.js         # Registration, login, logout
    │   └── transaction.controller.js  # Transfers and initial-funds flow
    ├── middlewares/
    │   └── auth.middleware.js   # JWT and system-user checks
    ├── models/
    │   ├── account.model.js     # Account schema and ledger balance aggregation
    │   ├── blacklist.model.js   # Blacklisted JWTs with TTL index
    │   ├── ledger.model.js      # Immutable debit/credit records
    │   ├── transaction.model.js # Transfer state and idempotency key
    │   └── user.model.js        # User schema and password hashing
    ├── routes/
    │   ├── account.routes.js    # /api/accounts endpoints
    │   ├── auth.routes.js       # Registration, login, logout routes
    │   └── transaction.routes.js # /api/transactions routes
    └── services/
        └── email.service.js     # Gmail OAuth2 mail transport and templates
```

## Data models / database schema

| Model | Fields and constraints |
|---|---|
| `user` | `email` string, required, trimmed/lowercased, regex-validated, unique; `name` string required; `password` string required, minimum 6 characters, hidden by default and bcrypt hashed with 10 rounds; `systemUser` boolean default false, immutable and hidden by default; timestamps. |
| `account` | `user` ObjectId reference to user, required and indexed; `status` enum `ACTIVE`, `FROZEN`, `CLOSED`, default `ACTIVE`; `currency` string required, default `INR`; timestamps; compound index on user/status. Balance is derived from ledger records. |
| `transaction` | `fromAccount` and `toAccount` ObjectId references, required and indexed; `status` enum `PENDING`, `COMPLETED`, `FAILED`, `REVERSED`, default `PENDING`; numeric `amount` required, minimum 0; required unique indexed `idempotencyKey`; timestamps. |
| `ledger` | `account` ObjectId reference, `amount` number, `transaction` ObjectId reference, and `type` enum `DEBIT`/`CREDIT`, all required and immutable. Ledger mutation query hooks throw errors. |
| `tokenBlacklist` | Required unique token string; timestamps; TTL index removes records after 3 days. |

## Getting started

### Prerequisites

- Node.js and npm.
- A MongoDB instance. The transfer endpoint uses MongoDB sessions/transactions, which require a replica set or a transaction-capable cluster.
- Gmail OAuth2 credentials if email delivery is desired.

### Installation

```bash
git clone <repository-url>
cd "BACKEND LEDGER"
npm install
```

### Environment variables

Create `.env` in the project root. The application reads the following names:

```dotenv
MONGO_URI=<mongodb-connection-string>
JWT_SECRET=<long-random-secret>
EMAIL_USER=<gmail-address>
CLIENT_ID=<google-oauth-client-id>
CLIENT_SECRET=<google-oauth-client-secret>
REFRESH_TOKEN=<google-oauth-refresh-token>
```

No `.env.example` is included in the repository. The server listens on port `3000` in `server.js`; the port is not configurable through an environment variable.

### Database setup and seeding

Set `MONGO_URI` to a reachable MongoDB database. No migration or seed script is provided. There is no documented way in this repository to create a `systemUser`; the system initial-funds route requires such a user to authenticate.

### Running the app

Development:

```bash
npm run dev
```

Production-style process:

```bash
npm start
```

Both commands start `server.js` on port 3000. `npm run dev` invokes `npx nodemon`.

## API documentation

Base URL for local use: `http://localhost:3000`. JSON request bodies are expected where applicable. Protected routes accept the JWT in the `token` cookie or as `Authorization: Bearer <token>`.

### Health / root

| Method | URL | Auth | Result |
|---|---|---|---|
| GET | `/` | No | `200`, plain text `Welcome to the Banking API` |

### Authentication

Both `/auth/...` and `/api/auth/...` are mounted aliases.

| Method | URL | Auth | Request | Success |
|---|---|---|---|---|
| POST | `/api/auth/register` | No | `{ "email": "person@example.com", "name": "Person", "password": "example-password" }` | `201`, `{ "message": "User registered successfully", "user": { "_id": "...", "email": "...", "name": "..." }, "token": "<jwt>" }`; also sets `token` cookie. |
| POST | `/api/auth/login` | No | `{ "email": "person@example.com", "password": "example-password" }` | `200`, same user/token shape; also sets cookie. |
| POST | `/api/auth/logout` | No | No body required | `200`, `{ "message": "User logged out successfully" }` or already-logged-out message. |

Example:

```bash
curl -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" -d '{"email":"person@example.com","password":"example-password"}'
```

Registration returns `422` for an email already found; login returns `401` for invalid credentials. Schema validation and unexpected errors have no centralized response mapping.

### Accounts

All account routes require authentication and scope account reads to the authenticated user.

| Method | URL | Request | Success |
|---|---|---|---|
| POST | `/api/accounts/` | No body required | `201`, `{ "message": "Account created successfully", "account": { ... } }` |
| GET | `/api/accounts/` | None | `200`, `{ "message": "Accounts retrieved successfully", "accounts": [ ... ] }` |
| GET | `/api/accounts/balance/:accountId` | Account ID in path | `200`, `{ "message": "Account balance retrieved successfully", "balance": 0 }` (example) |

Example:

```bash
curl http://localhost:3000/api/accounts/ -H "Authorization: Bearer <jwt>"
```

Balance lookup returns `404` if the account does not belong to the caller or does not exist.

### Transactions

| Method | URL | Auth | Request | Success |
|---|---|---|---|---|
| POST | `/api/transactions/` | User JWT | `{ "fromAccount": "<account-id>", "toAccount": "<account-id>", "amount": 25, "idempotencyKey": "unique-request-key" }` | `201`, `{ "message": "Transaction completed successfully", "transaction": { ... } }` |
| POST | `/api/transactions/system/initial-funds` | JWT for a user whose `systemUser` is true | `{ "toAccount": "<account-id>", "amount": 25, "idempotencyKey": "unique-request-key" }` | Intended `201` transaction response. |

Example transfer:

```bash
curl -X POST http://localhost:3000/api/transactions/ -H "Authorization: Bearer <jwt>" -H "Content-Type: application/json" -d '{"fromAccount":"<from-account-id>","toAccount":"<to-account-id>","amount":25,"idempotencyKey":"request-123"}'
```

The regular transfer returns `400` for missing fields, inactive accounts, or insufficient funds; `404` if either account is missing. Repeated idempotency keys can return `200` with completed/pending details or `500` for prior failed/reversed status. The initial-funds route returns `400` for missing fields and `404` for missing accounts.

## Authentication and authorization

Registration and login sign a JWT containing `userId`, valid for three days, and return it in the response while setting a `token` cookie. Middleware reads that cookie or a bearer token, checks the blacklist, verifies the JWT with `JWT_SECRET`, and attaches the user to `req.user`. Account endpoints and regular transfers require a valid user token. The initial-funds route also requires `systemUser: true`. Logout clears the cookie and stores the presented token in the blacklist; blacklist records expire after three days.

## Error handling

Errors are returned as JSON by route/controller branches, generally with a `message` and sometimes `status: "failed"`. There is no application-wide error middleware, so uncaught controller or database errors may not follow a consistent response shape.

Common explicit status codes include `400` invalid/missing transaction input or insufficient balance, `401` missing/invalid/blacklisted token or bad credentials, `403` non-system user, `404` account not found, `422` duplicate registration email, and `500` prior failed/reversed idempotent transaction. Successful calls use `200` or `201`.

## Testing

No tests are present. `npm test` is a placeholder that exits with an error (`Error: no test specified`).

## Deployment

The application is deployed on Render: [https://backend-ledger-togb.onrender.com](https://backend-ledger-togb.onrender.com).

Current Render settings:

| Setting | Value |
|---|---|
| Source | `ameya1953/backend-ledger` |
| Branch | `main` |
| Root directory | Repository root (not explicitly set) |
| Build command | `npm install` |
| Start command | `npm start` (the project start script; the supplied settings did not show the configured Render value) |
| Auto-deploy | Off |

For redeployments, configure the required environment variables in Render and use a transaction-capable MongoDB deployment. Since auto-deploy is off, code changes require a manual deploy from Render.

## Security notes and best practices

- Keep `.env` out of version control and rotate credentials if exposed.
- Serve the API over HTTPS and configure production cookie options such as `httpOnly`, `secure`, and an appropriate `sameSite` policy; the current code sets a cookie without these options.
- Add request validation and centralized error handling before exposing the API publicly.
- Use strong JWT secrets and consider short-lived access tokens and a managed revocation strategy.
- Review transfer authorization and balance checks: as implemented, any authenticated caller can submit account IDs, and the transfer controller does not verify sender ownership.
- Use integer minor units or a decimal type for money in production to avoid floating point precision issues.

## Known limitations and future improvements

- No tests, seed scripts, migrations, or documented system-user provisioning exist.
- Transfer input does not reject non-positive amounts; the insufficient-balance branch does not return, so an underfunded transfer may continue.
- Transfer code has no ownership check for the source account, and the idempotency check is not itself a concurrency-safe reservation.
- The initial-funds flow does not save the transaction document or explicitly set its status in MongoDB, and does not verify target account status or idempotency.
- The transaction catch path does not explicitly abort/end the session; transaction failure handling should be hardened.
- Registration sends email after sending the HTTP response; email errors are logged/swallowed by the email service.
- The transfer flow includes a fixed 15-second delay, which affects throughput and request latency.
- Amounts use JavaScript `Number`; currency is stored per account but transfers do not enforce matching currencies.
- `server.js` overrides DNS servers and hardcodes the listening port.

## Contributing

Open an issue or submit a pull request with a focused change and a clear description. Add automated tests for behavior changes when a test framework is introduced.

## License

`package.json` declares ISC. Confirm the intended license before redistributing; no `LICENSE` file is present.

## Author

Author: `Ameya Yogesh Patil`  


## Notes / Assumptions

- Node.js version and MongoDB version are not declared in the repository.
- The initial-funds endpoint appears intended to transfer from a system account associated with the authenticated system user; the controller currently queries an account by that user's ID.
- Response examples use placeholder IDs and values and summarize the shapes returned by the controllers.
- No `.gitignore`, README, test suite, or license text was present in the visible project files.



