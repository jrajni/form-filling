# Project status

Updated 2026-11-30. Functional demonstration target is December 1, 2026.

| Milestone | Status |
| --- | --- |
| Auth, invitations, registration and onboarding | Auth, issuance, and redemption verified on development with synthetic accounts. Migrations through 20261130000600 are applied on development. The local public /register route returns HTTP 200 without a session. Local links open only on the device running the app. The reported link host was not supplied, so the original 404 remains unverified. |
| 1. Consent and enrollment | The original versioned consent is available on development. The simplified path opens consent directly and grants diary access after acceptance without researcher review. The new migration awaits approval. |
| 2. Diary | Multiple episodes and medications, IST dates, retrospective entry, retry-safe saves and patient history implemented locally. Active patients land on the diary with header sign-out. |
| 3. Researcher review | Assigned participant details, date filtering and descriptive summaries implemented locally. Dashboard, Add Patient and Assigned Participants have separate tabs. Researcher sign-out is in the header. |
| 4–7. Clinical workflows | Source-based intake and initial trigger-point forms, versioned raw responses, actual assessment dates and treatment week dates implemented locally. Third-party instruments, scoring, declaration and affected repeated outcomes remain gated. |
| 8. Excel | Researcher-only export and audit implemented locally. Withdrawn participants excluded. |
| Verification | Source consent copy was raster-compared with the original. 18 Node tests, four local PostgreSQL fixtures, lint, type checking and the production build passed. Tests cover consent through activation, diary/RLS, raw assessment data, and export eligibility. The live database has the current consent version and the consent, diary, and export functions. Signed-in expanded MVP and device checks are pending. |

## Next step

Confirm whether researcher identity verification should return as a required activation gate. Keep the pending direct-to-diary migration unapplied while that decision is open. For registration, run the [synthetic end-to-end checks](docs/AUTH_SETUP.md#verify-the-expanded-mvp) and resolve the [clinical decisions](docs/FUNCTIONAL_REQUIREMENTS.md#remaining-clinical-decisions-and-readiness).
