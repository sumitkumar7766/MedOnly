# MedOnly Hospital Portal — Registration, Verification & Onboarding

## Architecture

A hospital is modeled as a separate organization entity (`Hospital`) connected to user accounts (`User` with role `HOSPITAL_ADMIN` or `HOSPITAL_STAFF`) via `HospitalMembership`. One hospital can have multiple authorized staff accounts with strict organization-level isolation enforced by `apps/api/src/middleware/hospitalAuth.ts`.

### Collections Added / Extended
- `Hospital` (extended with `ownershipType`, `facilityCategory`, `yearEstablished`, `description`, `bedCount`, `branchCount`, `district`, `country`, `landmark`, `publicationStatus`, `profileViews`)
- `User` (extended roles: `HOSPITAL_ADMIN`, `HOSPITAL_STAFF`; lockout fields: `failedLoginAttempts`, `lockUntil`)
- `HospitalMembership` (unique `{ userId, hospitalId }`, role enum: `HOSPITAL_ADMIN | HOSPITAL_MANAGER | HOSPITAL_DATA_MANAGER | HOSPITAL_VIEWER`)
- `HospitalApplication` (collision-safe ID `MED-HOSP-YYYY-XXXXXX`, full status workflow, `internalNotes` excluded via `select: false`, `reviewHistory`)
- `HospitalDocument` (magic-byte verified PDF/JPG/PNG/WEBP, private storage `./storage/private-hospital-docs`, `storageKey` hidden via `select: false`)
- `VerificationToken` (SHA-256 hashed email tokens & mobile OTPs, expiry TTL index, attempt cap, resend cooldown)
- `HospitalInvitation` (role-scoped staff invitations with hashed opaque tokens)
- `HospitalAuditLog` (immutable per-hospital action log)

## API Endpoints (prefix `/api/v1`)

| Area | Endpoint |
| --- | --- |
| Registration | `POST /hospitals/register`, `PATCH /hospitals/registration/:id`, `POST /hospitals/registration/:id/documents`, `POST /hospitals/registration/:id/submit`, `GET /hospitals/registration/:id/status` |
| Verification | `POST /hospitals/verify-email`, `POST /hospitals/verify-mobile`, `POST /hospitals/resend-verification` |
| Hospital Auth | `POST /hospital/auth/login`, `POST /hospital/auth/logout`, `POST /hospital/auth/refresh`, `GET /hospital/auth/me`, `POST /hospital/auth/forgot-password`, `POST /hospital/auth/reset-password` |
| Portal | `GET /hospital/dashboard`, `GET /hospital/profile`, `PATCH /hospital/profile`, `GET /hospital/documents/:docId/download` |
| Staff | `GET /hospital/staff`, `POST /hospital/staff/invite`, `POST /hospital/staff/accept-invitation`, `PATCH /hospital/staff/:id`, `POST /hospital/staff/:id/deactivate` |
| Admin Review | `GET /admin/hospital-applications`, `GET /admin/hospital-applications/:id`, `POST /admin/hospital-applications/:id/approve`, `POST /admin/hospital-applications/:id/reject`, `POST /admin/hospital-applications/:id/request-correction`, `POST /admin/hospital-applications/:id/suspend`, `GET /admin/hospital-applications/:id/documents/:docId/download` |

## Web Portal Routes
- `/hospital`, `/hospital/register`, `/hospital/verify`, `/hospital/login`, `/hospital/forgot-password`, `/hospital/reset-password`, `/hospital/status`, `/hospital/invite/accept`
- `/hospital/dashboard`, `/hospital/profile`, `/hospital/staff`
- `/admin/hospital-applications` (integrated into Admin Console sidebar)

## Provider Configuration Notes
- **SMTP Email (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`):** When unconfigured, verification & password-reset endpoints honestly report `emailDelivered: false` instead of faking delivery.
- **SMS OTP Provider:** Not configured in this environment; OTPs are generated and stored hashed securely without claiming external SMS delivery.
