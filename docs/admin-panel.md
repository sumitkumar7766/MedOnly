# MedOnly Admin Panel Documentation

The MedOnly Admin Panel provides full operational, catalog, verification, monitoring, and governance management backed by MongoDB and enforced via granular backend RBAC permissions.

## Admin Sub-Roles & Permissions

All `/api/v1/admin/*` routes require `authenticate`, `authorize('ADMIN')`, and a granular permission enforced by `apps/api/src/middleware/adminPermission.ts`. Existing admin accounts without an explicit `adminRole` default to `SUPER_ADMIN`.

- **SUPER_ADMIN**: Full platform access, including administrator provisioning, role matrix, and global platform settings.
- **OPERATIONS_ADMIN**: Users/patients, hospitals, doctors, specialties, verification queue, notifications.
- **DATA_MANAGER**: Hospitals, doctors, specialties, treatments, pricing, medicines, data sources, verification.
- **BILLING_ADMIN**: Bill analysis job monitoring (metadata only) and safe retry of `FAILED` jobs.
- **CONTENT_MANAGER**: Notifications broadcasts and informational catalog visibility.
- **ANALYST**: Read-only access to dashboards, analytics, trends, and verification views.

## Privacy & Safety Guarantees

- Patient phone numbers are masked (`******1234`) in admin directory and inspection endpoints.
- Private patient medical bill contents, storage keys, original filenames, and AI chat transcripts are excluded from admin endpoints by default.
- LLM/API keys are never exposed in responses or stored in `PlatformSetting`; only masked status is reported.
- Deactivating the last active `SUPER_ADMIN` is blocked (`400 Bad Request`).
- Suspending a user immediately revokes all active refresh sessions.
- Administrative mutations are recorded in the immutable `AdminAuditLog` collection.

## Backend Endpoints (`/api/v1/admin`)

| Area | Endpoints |
| --- | --- |
| Overview & Trends | `GET /dashboard`, `GET /analytics/trends?days=14` |
| Patients / Users | `GET /users`, `GET /users/:id`, `PATCH /users/:id/status`, `POST /users/:id/revoke-sessions` |
| Hospitals CMS | `GET /hospitals`, `POST /hospitals`, `PATCH /hospitals/:id`, `POST /hospitals/:id/verify`, `DELETE /hospitals/:id` |
| Doctors CMS | `GET /doctors`, `POST /doctors`, `POST /doctors/:id/verify`, `DELETE /doctors/:id` |
| Specialties CMS | `GET /specialties`, `POST /specialties`, `DELETE /specialties/:id` |
| Treatments & Pricing | `GET /treatments`, `POST /treatments`, `GET /pricing`, `POST /pricing`, `POST /pricing/:id/approve` |
| Medicines & Sources | `GET /medicines`, `POST /medicines`, `GET /data-sources`, `POST /data-sources` |
| Verification Queue | `GET /verification-queue` |
| Bill Jobs | `GET /bills/jobs`, `POST /bills/jobs/:id/retry` |
| AI Monitoring | `GET /ai/monitoring` |
| Notifications | `GET /notifications`, `POST /notifications/send` |
| Governance | `GET /administrators`, `POST /administrators`, `GET /audit-logs`, `GET /settings`, `PATCH /settings` |

## Frontend Console Routes (`apps/web`)

- `/admin/dashboard` — Overview, KPIs, 14-day trends, system health, recent audit activity
- `/admin/patients` — Search, filter, inspect (masked), suspend/reactivate, revoke sessions
- `/admin/verification` — Unified queue across hospitals, doctors, pricing, medicines
- `/admin/hospitals`, `/admin/doctors`, `/admin/specialties`, `/admin/treatments`, `/admin/pricing`, `/admin/medicines`, `/admin/data-sources` — Full catalog CMS
- `/admin/bills`, `/admin/ai-monitoring`, `/admin/notifications` — Pipeline operations & broadcasts
- `/admin/administrators`, `/admin/audit-logs`, `/admin/settings` — RBAC governance & runtime settings
