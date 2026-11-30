# Architecture

## Application and dependency boundaries

Use a single Next.js App Router PWA with strict TypeScript and pnpm, organized as a feature-based modular monolith. Keep dependencies and abstractions tied to concrete needs. See [ADR 0009](adr/README.md#0009--nextjs-pwa-first-functional-mvp) for the decision and PushLab evidence.

| Layer | Responsibility |
| --- | --- |
| Presentation | Thin route files in `src/app`, mobile-first Mantine screens in `src/features`, and React Hook Form for the diary milestone |
| Application | Patient registration, episode submissions and history, researcher summaries, and reporting |
| Domain | Episode identifiers and protocol-approved field and summary semantics |
| Data access | Supabase Auth and PostgreSQL, Zod input validation, and user-scoped queries and writes |

Use trusted Next.js server or database paths for privileged operations. Verify framework, auth, validation, and workbook dependencies as needed by each milestone.

## Data model and integrity

| Concept | Responsibility |
| --- | --- |
| Roles and ownership | One researcher and multiple patients within the initial single study |
| Identity and enrollment | Store identity separately and link through restricted enrollment records with opaque study participant IDs |
| Diary entries | Give each headache episode a stable ID and distinguish episode time from submission time. Preserve applicable local dates, units, and provenance. Distinguish missing values and preserve amendments. |
| Audit and export events | Record actor, study, action, time, and appropriate scope for privileged changes and exports |

Consent decisions refer to immutable document versions. Episode batches are atomic and idempotent within the patient enrollment, with separate medication records. Questionnaire responses reference published instrument versions and dated assessments. See [functional requirements](FUNCTIONAL_REQUIREMENTS.md) for clinical decisions.

Use database constraints and idempotent writes for concurrent retries. Use the source PDF and confirmed episode timing rules to define storage and validation.

## Access, storage, and research governance

Use Supabase Auth and database-backed roles with row-level security (RLS) on exposed tables. Scope access to the patient’s own records or the authorized study researcher. Enforce permissions for patient account creation, record access, and exports on trusted server or database paths. Keep privileged keys server-side. Verify denial of cross-patient reads and unprivileged operations, including after revocation. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

Ordinary authenticated sessions have read-only table grants. Researcher issuance uses a narrowly scoped database function that checks the caller’s stored role, derives ownership from the session, and creates the pending participant and invitation atomically. A patient can read their own profile and active participant row. A researcher can read their own profile and participant rows assigned to their account. Profile writes remain reserved for trusted provisioning. Pending patients can open Add headache directly. Saving requires an active enrollment after consent. The dashboard derives stages from enrollment milestones and groups pre-consent states. For the synthetic demonstration, the database activates the linked enrollment only after validating matching acceptance evidence. The original assigned-researcher verification function and audit fields remain available. Institutional approval of simplified activation is a clinical-use gate. Withdrawn patients are denied workspace access. Invitation records are inaccessible to ordinary sessions. See [development auth setup](AUTH_SETUP.md) for migration order and invitation lifecycle. Ordinary queries use the signed-in client under RLS. The isolated server-only admin client is reserved for trusted provisioning.

Use HTTPS and test browser session refresh, sign-out, and expiry. Account for shared devices and script injection. Keep clinical records out of URLs, service worker caches, persisted browser caches, telemetry, and ordinary logs. Clear sensitive client state on sign-out and access changes. Apply private, no-store caching to authenticated responses.

Use approved encryption at rest, least privilege, and separation of identity and responses. Define retention, withdrawal and deletion behavior, backup schedules, restore tests, audit access, and incident ownership. Validate digital collection, Supabase and region, electronic consent workflows, and each third-party service separately with the institution before processing real records.

## Excel reporting

Authorize, scope, audit, and pseudonymize the export data at a trusted boundary. Evaluate ExcelJS and alternatives with a representative workbook in the desktop researcher workflow. Prefer browser download for the desktop researcher workflow. If generation needs to move server-side, use the existing Next.js server boundary where practical. Verify Excel opens the file, cells have expected data types, missing values stay distinguishable, user-supplied strings cannot become formulas, and exported counts match scope.

## Distribution and cost

Serve the responsive PWA over HTTPS. Verify the manifest, icons, installation, and authenticated navigation on Android Chrome and iPhone Safari. Limit service worker caching to public app assets.

Validate hosting and Supabase quotas, availability, authentication email delivery, observability, and recovery with synthetic data. Keep initial incremental spend at zero and get explicit approval for paid services. Confirm provider and region approval before hosting real research data. [Supabase pricing](https://supabase.com/pricing)
