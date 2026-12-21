# MedOnly System Architecture

- **Unified Backend:** Web (`apps/web`) and Mobile (`apps/mobile`) communicate strictly with `apps/api` (`/api/v1`). All AI navigation, OpenRouter LLM streaming, EN/HI/Hinglish safety rules, and deterministic bill intelligence run directly inside `apps/api`. Clients never receive LLM, OCR, or database credentials.
- **Auth & Sessions:** Short-lived JWT access tokens kept in memory, paired with SHA-256-hashed rotating refresh tokens stored in MongoDB `Session` documents (HttpOnly cookie on web; Expo SecureStore on mobile).
- **Deterministic Core vs AI:** Emergency red-flag checks, cost estimation, bill arithmetic, duplicate candidate matching, and strict medicine equivalence matching all execute in deterministic code. LLMs only assist with explanations and natural-language navigation.
- **Data Provenance:** Every hospital, doctor, price, diagnostic, and medicine record tracks `provenance.verificationStatus` (`VERIFIED`, `HOSPITAL_PUBLISHED`, `PROVIDER_ESTIMATE`, `HISTORICAL`, `UNVERIFIED`, `DEMO_ILLUSTRATIVE`).
