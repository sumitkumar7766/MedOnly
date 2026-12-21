# MedOnly

**Better Healthcare. Smarter Decisions. Lower Costs.**

MedOnly is an AI-powered healthcare navigation, medical cost intelligence, bill verification, and medicine price optimization platform built as a unified TypeScript monorepo.

## Architecture

| Workspace | Stack | Purpose |
|---|---|---|
| `apps/web` | React 18, Vite 6, TypeScript, Tailwind CSS v4, React Router, TanStack Query | Public site, patient portal, and admin console |
| `apps/mobile` | React Native, Expo 52, Expo Router, SecureStore | Native iOS/Android patient app sharing the same API |
| `apps/api` | Node.js, Express 5, TypeScript, Mongoose, Zod, JWT, PDFKit | Unified backend REST API (`/api/v1`) with embedded OpenRouter AI, safety rules, bill intelligence & OCR abstraction |
| `packages/design-tokens` | TypeScript | Shared MedOnly color, typography, spacing, and radius tokens |
| `packages/shared-types` | TypeScript | Shared API, auth, AI, cost, bill, and medicine contracts |

## Prerequisites

- Node.js `>=20.0.0`, npm `>=10.0.0`
- MongoDB `7.x` (local service or Atlas URI)

## Local Setup

1. Copy `.env.example` to `apps/api/.env` (or root `.env`) and fill in your local values (never commit `.env`).
2. Note: Default API port is **`5001`** to avoid colliding with macOS AirPlay Receiver on port `5000`.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Build shared packages:
   ```bash
   npm run build:packages
   ```
5. Optional: Seed clearly labeled `DEMO_ILLUSTRATIVE` development catalog data:
   ```bash
   npm run seed:catalog
   ```
6. Provision an admin account using environment variables (`ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`):
   ```bash
   npm run seed:admin
   ```

## Running Locally

```bash
npm run dev:api      # Unified Backend + Embedded AI (http://localhost:5001/api/v1)
npm run dev:web      # http://localhost:5173
npm run dev:mobile   # Expo dev server
```

## Production Build & Deploy

```bash
npm run build:api    # Builds shared packages + unified apps/api
npm run start        # Starts apps/api/dist/server.js
npm run deploy:api   # Builds & starts in one command
```

## Testing & Verification

```bash
npm run typecheck
npm run test:api     # Isolated mongodb-memory-server + supertest + embedded AI suite
npm run test:web     # Vitest + React Testing Library
npm run build        # Builds shared packages, API, and Web production bundle
```

## External Provider Status

Unconfigured external providers return honest `503` or empty states — MedOnly never fabricates live responses:
- **OpenRouter / LLM (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL`)**: embedded directly in `apps/api`; deterministic EN/HI/Hinglish emergency safety checks always run first.
- **OCR (`OCR_PROVIDER`)**: configurable OCR abstraction returning `503` when unconfigured (manual line-item entry always works).
- **Email (`SMTP_*`)**: optional SMTP for password reset delivery.
- **Hospital / Pharmacy Data**: managed MongoDB records with explicit `provenance.verificationStatus`; demo records are marked `DEMO_ILLUSTRATIVE`.

## Docker Deployment

```bash
docker compose up --build
```

Deploys `mongo`, `api` (unified backend + AI), and `web`.

## Important Disclaimers

- MedOnly provides healthcare navigation and informational cost/billing analysis — **not** medical diagnosis, prescriptions, official hospital audits, or legal conclusions.
- Automated bill analysis never labels providers fraudulent; all findings require human verification.
- Review India DPDP Act and applicable healthcare/pharmacy compliance obligations with qualified legal counsel before production launch.
