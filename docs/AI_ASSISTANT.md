# MedOnly Unified Backend & AI Healthcare Guidance Assistant

All AI service capabilities (OpenRouter LLM orchestration, deterministic EN/HI/Hinglish emergency safety, 15-specialty taxonomy, context memory, structured guidance, bill intelligence, fuzzy duplicate detection, and OCR abstraction) have been **merged directly into `apps/api`**.

There is **no separate Python FastAPI service required** to run or deploy MedOnly.

---

## Single-Backend Architecture

```text
React Web (apps/web)  |  React Native Mobile (apps/mobile)
                         │
                         ▼
         Unified Backend API (apps/api — Node.js + Express)
         - Authentication, authorization & rate limiting
         - Embedded OpenRouter LLM client (+ fallback model & SSE streaming)
         - Deterministic emergency safety (EN / HI / Hinglish)
         - Controlled 12-tool backend execution layer
         - Bill intelligence, arithmetic validation & duplicate detection
         - MongoDB persistence (users, hospitals, doctors, costs, bills, chats)
```

---

## Environment Variables (`apps/api/.env`)

```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/medonly_dev
JWT_ACCESS_SECRET=replace-with-secure-random-access-secret-min-32-chars
JWT_REFRESH_SECRET=replace-with-secure-random-refresh-secret-min-32-chars

# OpenRouter (runs directly inside apps/api — never exposed to frontend)
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=google/gemini-2.0-flash-001
OPENROUTER_FALLBACK_MODEL=openai/gpt-4o-mini
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_TIMEOUT=60
OPENROUTER_SITE_URL=http://localhost:5173
OPENROUTER_APP_NAME=MedOnly AI Healthcare Guide
LLM_PROVIDER=openrouter

# Optional OCR adapter
OCR_PROVIDER=none
OCR_API_KEY=
```

---

## One-Place Backend Commands (from repo root)

```bash
# Development
npm run dev:api

# Build (shared packages + unified API)
npm run build:api

# Production Start
npm run start

# Build & Start in one command
npm run deploy:api

# Run all backend & AI tests
npm run test:api

# Seed catalog or admin
npm run seed:catalog
npm run seed:admin
```

With Docker Compose (`docker-compose.yml`), only **mongo**, **api** (unified backend + AI), and **web** are deployed.

> Note: `apps/ai-service/` is retained only as legacy reference and is no longer required at runtime or during deployment.
