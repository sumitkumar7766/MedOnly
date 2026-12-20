# MedOnly Security, Privacy & API Summary

## Security Controls Implemented
- Password hashing with `bcryptjs` (salt rounds: 12).
- Public registration strictly assigns `role: 'PATIENT'`; no public admin signup exists.
- Refresh token rotation with server-side SHA-256 hashes & revocation.
- Helmet headers, CORS allowlist, Zod validation (`.strict()` on profile updates), rate limiting on auth/forgot/AI routes.
- Magic-byte signature validation on bill uploads; private storage keys excluded from API queries.
- Logger redacts passwords, tokens, cookies, secrets, and raw OCR text.

## Core API Route Groups (`/api/v1`)
- `/auth`: `register`, `login`, `refresh`, `logout`, `me`, `forgot-password`, `reset-password`
- `/users`: `me` (GET/PATCH/DELETE), `me/password`, `me/saved-items`
- `/notifications`: list, mark read, read-all
- `/ai`: `chat`, `symptom-navigation`, `conversations`
- `/hospitals` & `/doctors`: search, `nearby` (`2dsphere`), specialties, details
- `/treatments`, `/cost-estimator/estimate`, `/cost-estimator/compare`, `/diagnostics`
- `/budgets`: budget & expense CRUD
- `/bills`: `upload`, list, detail, `items`, `details`, `analyze`, `findings/:id/review`, `report` (PDF), delete
- `/medicines`: list, `search`, details, `compare` (strict equivalence)
- `/admin`: `dashboard`, `users`, `hospitals`, `treatments`, `pricing`, `audit-logs`
