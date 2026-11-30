# Project status

Updated 2026-11-30. Functional demonstration target is December 1, 2026.

| Milestone | Status |
| --- | --- |
| Auth, invitations, registration and onboarding | Auth, issuance, and redemption verified on development with synthetic accounts. Migrations through 20261130000700 are applied on development. The local public /register route returns HTTP 200 without a session. Local links open only on the device running the app. The reported link host was not supplied, so the original 404 remains unverified. |
| 1. Consent and enrollment | For the synthetic demonstration, valid acceptance of versioned consent automatically activates the linked patient. Patient sign-in and registration open Add headache directly. Pending patients can try the form and complete consent before saving. Researcher identity verification and historical audit fields remain available. |
| 2. Diary | Multiple episodes and medications, IST dates, retrospective entry, retry-safe saves and patient history implemented locally. Active patients land on the diary with header sign-out. |
| 3. Researcher review | Assigned participant details, date filtering and descriptive summaries implemented locally. Dashboard, Add Patient and Assigned Participants have separate tabs. Researcher sign-out is in the header. |
| 4–7. Clinical workflows | Source-based intake and initial trigger-point forms, versioned raw responses, actual assessment dates and treatment week dates implemented locally. Third-party instruments, scoring, declaration and affected repeated outcomes remain gated. |
| 8. Excel | Researcher-only export and audit implemented locally. Withdrawn participants excluded. |
| Verification | Lint, type checking, 21 Node tests, five distinct local PostgreSQL fixtures and the production build passed. The functional fixture passed on both enrollment workflows. Live app HTTP checks with synthetic accounts covered researcher login, Add Patient, registration URL, redemption and replay rejection, consent, automatic activation, immediate diary access, multiple episodes and medications, retrospective and overnight entries, retry, history, researcher review, date filters and means, XLSX download and withdrawn exclusion, unauthorized routes and logout. Live signed-in RPC checks recorded the baseline assessment date and both initial assessment and trigger-point responses. Browser interaction with those forms and mobile checks remain pending. |

## Migration and deployment status

The approved `20261130000700_activate_after_patient_consent.sql` was the only migration in the dry run and was applied only to `physio-research-dev`. No previously applied migration changed. Read-only verification confirmed that participant RLS and researcher review remain available and authenticated roles cannot update participants directly. The preflight found no accepted pending participants eligible for backfill.

Public deployment was not performed. For the synthetic mobile walkthrough, use the [Vercel preparation checklist](docs/AUTH_SETUP.md#vercel-and-mobile-preparation). Institutional approval of the simplified workflow, approved hosting, security validation, researcher MFA and assisted account recovery remain clinical-use gates.

## Next step

Walk through the [synthetic browser checklist](docs/AUTH_SETUP.md#verify-the-expanded-mvp) and verify hosted registration on Android Chrome and iPhone Safari after deployment approval. Resolve the [open clinical decisions](docs/FUNCTIONAL_REQUIREMENTS.md#remaining-clinical-decisions-and-readiness) before any clinical use.
