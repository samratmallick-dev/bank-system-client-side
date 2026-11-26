# BankSystem client

Production React front end for the Express/MongoDB banking service in `../bank-system-server-side`. It contains a customer portal and an administrator portal wired to the real API, not mock screens.

## Requirements

- Node 18+ (Node 26 used for verification)
- The backend running with `CLIENT_URL` including this app's origin. The checked-in backend `.env` allows `http://localhost:5173`, `5174` and `5175`.

## Environment

Copy `.env.example` to `.env`. Defaults:

```
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_SOCKET_URL=http://localhost:4000
VITE_SOCKET_PATH=/socket.io
VITE_PROBE_ROLE=true
```

The API prefix `/api/v1` is hard-coded by the backend; there is no backend env var for it.

## Install

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
```

## Develop

```bash
npm run dev
```

Open `http://localhost:5173`. If you use another port, add it to the backend's `CLIENT_URL`, or CORS and the browser-origin check will reject mutations.

## Production build

```bash
npm run build     # tsc -b && vite build
npm run preview   # serves dist locally
npm run lint
```

The build emits a single JS chunk (~634 kB, ~185 kB gzip). Code splitting is a future optimisation, not a correctness issue.

## What is implemented

| Area | Screens |
| --- | --- |
| Public | Sign in, registration |
| Customer | Overview, accounts, account detail, account settings, account creation, transfers, withdrawals, transaction history and detail, KYC submission and document upload, notifications, banks and branches, sessions, change password |
| Administrator | Overview, KYC review queue, account inspection, bank and branch management, audit log, reconciliation, deposit/credit/fee/reversal processing, webhook dead letters, user deactivation |

All HTTP traffic goes through the single Axios instance in `src/api/client.ts`. All forms use React Hook Form with Zod and `zodResolver`. No access or refresh token is written to storage; the access token lives in memory and the refresh token is the server's HTTP-only cookie.

See `API_INTEGRATION.md` for endpoint mapping and `TESTING.md` for verification evidence and limitations. See `design.md` for the Hallmark design system.

## Source layout

```
src/
  api/client.ts        centralized Axios, refresh queue, error normalization
  services/            one module per backend resource
  types/               wire types mirrored from backend views
  schemas/             Zod schemas aligned to backend validators
  contexts/            auth, socket/notifications, feedback
  components/ui/       fields, badges, dialog, state views
  components/layout/   customer and admin shell, public shell
  features/auth|customer|admin/
  routes/              protected routes and the route table
  lib/                 money, dates, errors, token store
  tokens.css base.css app.css index.css
```
