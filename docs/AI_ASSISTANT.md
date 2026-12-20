# MedOnly AI Healthcare Guidance & Decision Support Assistant

Powered by **OpenRouter API**, orchestrated across **React Web**, **React Native (Expo)**, **Node.js + Express**, **Python FastAPI**, and **MongoDB**.

> **Core Principle:** MedOnly AI is a **guide**, not a decision-maker. It explains options, compares verified records, highlights affordability and limitations, and suggests practical next steps. It never diagnoses, prescribes, adjusts doses, stops medication, or makes final healthcare decisions.

---

## Architecture

```text
React Web (apps/web)  |  React Native Mobile (apps/mobile)
                         │
                         ▼
         Node.js + Express Gateway (apps/api)
         - Authentication & ownership checks
         - Controlled 12-tool backend execution
         - Rate limiting & SSE streaming proxy
         - MongoDB conversation + context persistence
                         │
                         ▼
         Python FastAPI AI Service (apps/ai-service)
         - Deterministic emergency safety (EN / HI / Hinglish)
         - Version-controlled guidance system prompt
         - Intent, language & boundary classification
         - OpenRouter /chat/completions + fallback + SSE
                         │
                         ▼
                  OpenRouter API
```

---

## OpenRouter Configuration

Set these environment variables in your server environment (never commit real keys and never expose them to React or React Native):

```env
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=google/gemini-2.0-flash-001
OPENROUTER_FALLBACK_MODEL=openai/gpt-4o-mini
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_TIMEOUT=60
OPENROUTER_SITE_URL=http://localhost:5173
OPENROUTER_APP_NAME=MedOnly AI Healthcare Guide
LLM_PROVIDER=openrouter
AI_SERVICE_INTERNAL_SECRET=replace-with-shared-internal-secret-min-24-chars
AI_SERVICE_TIMEOUT_MS=65000
```

When `OPENROUTER_API_KEY` is missing, `/api/v1/ai/chat` and `/api/v1/ai/chat/stream` honestly return `503 Service Unavailable` instead of fabricating responses. Invalid keys (`401`/`403`) fail immediately without retrying fallback models.

---

## Controlled Backend Tools (`apps/api/src/modules/ai/aiTools.service.ts`)

1. `search_hospitals` — filters active hospital records by city, PIN code, specialty, and type
2. `get_hospital_details` — returns details and directions link for a specific hospital
3. `search_doctors` — filters active doctor listings by city and specialty
4. `search_specialties` — returns distinct specialties available in the catalog
5. `estimate_treatment_cost` — reuses `calculateCostEstimate` (`cost.routes.ts`)
6. `compare_hospital_costs` — compares comparable same-treatment/room/city records and assigns relative affordability tiers (`MORE_AFFORDABLE`, `MID_RANGE`, `HIGHER_ESTIMATED_COST`)
7. `search_diagnostic_prices` — queries sourced diagnostic price records
8. `get_bill_analysis` — strict `userId` ownership check on uploaded bills & flagged findings
9. `search_medicine` — searches medicine catalog with strict equivalence verification
10. `compare_medicine_prices` — reuses `checkEquivalence` (`medicine.routes.ts`)
11. `get_patient_saved_hospitals` — strict `userId` ownership check on saved items
12. `get_healthcare_budget_summary` — strict `userId` ownership check on patient budgets

No arbitrary database queries, autonomous mutations, or cross-patient reads are permitted.

---

## Key API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/ai/status` | Service reachability, OpenRouter config status, active model, tool list |
| `POST` | `/api/v1/ai/chat` | Full structured chat turn with tool grounding & conversation persistence |
| `POST` | `/api/v1/ai/chat/stream` | Real-time SSE streaming (`meta`, `tools`, `token`, `done`, `error`) |
| `POST` | `/api/v1/ai/symptom-navigation` | Deterministic symptom-to-specialty guidance (15 specialties) |
| `GET` | `/api/v1/ai/conversations` | List authenticated patient's saved conversations |
| `GET` | `/api/v1/ai/conversations/:id` | Load conversation messages & `contextState` (ownership enforced) |
| `DELETE` | `/api/v1/ai/conversations/:id` | Delete conversation & messages (ownership enforced) |

---

## Emergency Safety & Clinical Boundaries

- Deterministic regex checks run **before** any OpenRouter call at **both** the Express gateway and FastAPI AI service.
- Recognizes emergency warning signs in **English, Hindi (Devanagari), and Hinglish** (chest pain, breathing difficulty, stroke signs, unconsciousness, heavy bleeding, seizure, severe allergy, suicidal crisis).
- Immediately returns India emergency numbers **112 / 108** and states chat cannot reliably assess emergencies and has not contacted emergency services.
- Detects dosage requests, stop-medication requests, diagnosis requests, and prompt-injection attempts.

---

## Running Tests

```bash
# Shared packages + TypeScript checks + Web tests + Web build
npm run build:packages
npm run typecheck
npm run test:web
npm run build:web

# Express API + AI Tools + Streaming E2E tests (uses mongodb-memory-server)
npm run test:api

# Python AI Service tests
cd apps/ai-service
pytest -q
```
