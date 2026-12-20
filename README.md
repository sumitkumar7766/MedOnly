# MedOnly

**Better Healthcare. Smarter Decisions. Lower Costs.**

MedOnly is an AI-powered healthcare navigation, medical cost intelligence, bill verification, and medicine price optimization platform built as a TypeScript + Python monorepo.

## Architecture

| Workspace | Stack | Purpose |
|---|---|---|
| `apps/web` | React 18, Vite 6, TypeScript, Tailwind CSS v4, React Router, TanStack Query | Public site, patient portal, and admin console |
| `apps/mobile` | React Native, Expo 52, Expo Router, SecureStore | Native iOS/Android patient app sharing the same API |
| `apps/api` | Node.js, Express 5, TypeScript, Mongoose, Zod, JWT, PDFKit | Public REST API gateway (`/api/v1`) |
| `apps/ai-service` | Python 3.13, FastAPI, Pydantic, RapidFuzz, httpx | Internal AI navigation, safety rules, OCR & bill intelligence |
| `packages/design-tokens` | TypeScript | Shared MedOnly color, typography, spacing, and radius tokens |
| `packages/shared-types` | TypeScript | Shared API, auth, cost, bill, and medicine contracts |

## Prerequisites

- Node.js `>=20.0.0`, npm `>=10.0.0`
- Python `3.13` (recommended for FastAPI/Pydantic wheel compatibility)
- MongoDB `7.x` (local service or Atlas URI)

## Local Setup

1. Copy `.env.example` to `.env` and fill in your local values (never commit `.env`).
2. Note: Default API port is **`5001`** to avoid colliding with macOS AirPlay Receiver on port `5000`.
3. Install JS workspace dependencies:
   ```bash
   npm install
   ```
4. Create Python venv for the AI service:
   ```bash
   cd apps/ai-service
   python3.13 -m venv .venv
   .venv/bin/pip install -r requirements.txt
   ```
5. Build shared packages:
   ```bash
   npm run build:packages
   ```
6. Optional: Seed clearly labeled `DEMO_ILLUSTRATIVE` development catalog data:
   ```bash
   npm run seed:catalog
   ```
7. Provision an admin account using environment variables (`ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`):
   ```bash
   npm run seed:admin
   ```

## Running Locally

```bash
npm run dev:api      # http://localhost:5001/api/v1
npm run dev:ai       # http://localhost:8000/health
npm run dev:web      # http://localhost:5173
npm run dev:mobile   # Expo dev server
```

## Testing & Verification

```bash
npm run typecheck
npm run test:api     # Isolated mongodb-memory-server + supertest suite
npm run test:web     # Vitest + React Testing Library
npm run test:ai      # Pytest suite (safety, symptom nav, bill intelligence)
npm run build        # Builds shared packages, API, and Web production bundle
```

## External Provider Status

Unconfigured external providers return honest `503` or empty states — MedOnly never fabricates live responses:
- **LLM (`LLM_PROVIDER`, `LLM_API_KEY`)**: supports `openai`, `openai_compatible`, `gemini`; deterministic emergency safety checks always run first.
- **OCR (`OCR_PROVIDER`)**: supports local `tesseract` adapter for images; cloud adapters (Document AI / Textract / Azure) require credentials.
- **Email (`SMTP_*`)**: optional SMTP for password reset delivery.
- **Hospital / Pharmacy Data**: managed MongoDB records with explicit `provenance.verificationStatus`; demo records are marked `DEMO_ILLUSTRATIVE`.

## Docker Deployment

```bash
docker compose up --build
```

## Important Disclaimers

- MedOnly provides healthcare navigation and informational cost/billing analysis — **not** medical diagnosis, prescriptions, official hospital audits, or legal conclusions.
- Automated bill analysis never labels providers fraudulent; all findings require human verification.
- Review India DPDP Act and applicable healthcare/pharmacy compliance obligations with qualified legal counsel before production launch.
