# Product requirements

PhysioResearch supports a migraine physiotherapy study of approximately 100–500 participants. The English-only functional demonstration targets December 1, 2026 and uses synthetic data.

## Frozen MVP

| Role | Capabilities |
| --- | --- |
| Patient | Sign in with mobile number and password, record a headache episode whenever it occurs, review entry history, and open entry details. |
| Researcher | Sign in with a manually provisioned researcher account, register patients through individually assigned invitations, view the patient list and headache records, review headache summaries, and download an Excel export. |

The diary must use the existing research requirements and source PDF for its fields and validation. Multiple episodes on the same day are independent records. An absence of entries carries no inference about headache occurrence. Confirm successful submissions only after persistence and handle retries without duplicating entries. Verify mobile-first layouts and PWA installation on Android and iOS.

## Authentication and activation

Use Indian mobile number and password with public sign-up disabled. Login, Add Patient, patient registration, and invitation redemption use a fixed `+91` prefix and a 10-digit mobile field. Apply the same client and server format rules and normalize to E.164 before Supabase Auth calls, invitation storage, or identity comparison. The researcher manually shares an individual invitation and verifies identity before account activation. Researchers and guides are manually provisioned under the researcher role. SMS OTP and paid messaging are outside scope. Researcher-assisted password recovery and researcher MFA are required before clinical use. See [development setup](AUTH_SETUP.md).

## Out of scope

Multilingual support, multiple researcher management, multiple study management, push notifications, reminders, React Native, Expo, AI, dynamic questionnaire builders, offline synchronization, and remaining clinical questionnaires and assessments pending researcher confirmation.

## Preserved research requirements

Preserve digital consent, researcher-completed questionnaires, headache diaries, assessments, and treatment workflows. Clinical questionnaire and assessment implementation remains deferred until researcher confirmation of instruments, timing, ownership, and protocol. Invitation acceptance and identity verification are distinct from study consent.

## Decisions requiring validation

- Locate the source PDF and confirm diary fields, validation, episode timing, timezone, backfill, and correction rules with the researcher.
- Confirm the headache summary measures, missing-data treatment, and approved Excel columns and recipients. Clinical scoring and any future instruments or translations require researcher confirmation.
- Confirm patient enrollment, consent, withdrawal, permissions, and audit visibility before use with real participants.
- Confirm provider and region approval, access isolation, retention, backups, restoration, incident handling, and cohort performance before real data processing. See [architecture](ARCHITECTURE.md).
