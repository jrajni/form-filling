# Learning log

## 2026-11-25 — Planning

- **Static export and PWA are separate decisions.** Rendering a site to static files simplifies hosting. Installation and offline behavior require their own implementation and device checks. [Next.js static export guide](https://nextjs.org/docs/app/guides/static-exports)
- **Validation and authorization solve different problems.** Zod can check whether submission data has the expected shape. Database policies and trusted operations determine which participant or study records a caller can access. [Supabase row-level security guide](https://supabase.com/docs/guides/database/postgres/row-level-security)
- **Share rules when two apps need them.** A web and native flow can reuse assessment and validation logic while each handles navigation, input, and storage through its platform. See [ADR 0002](adr/0002-workspace-and-data-boundaries.md).

## 2026-11-25 — Expo-first revision

- **A single application can have multiple distribution channels.** Expo Web builds from the same feature code as Android and iOS. A signed APK, an iOS test build, and an installable web app still have separate release requirements. See [ADR 0005](adr/0005-expo-first.md).
- **The operating system can deliver a scheduled reminder.** Scheduling can happen while the participant has the app open, and the OS handles later delivery. Remote delivery and Web Push have their own permissions and infrastructure. See [ADR 0008](adr/0008-notification-channels.md).
- **Server state and authorization have different lifecycles.** TanStack Query can cache a response, so sign-out and membership changes need explicit cache handling. Every new protected request still goes through the database authorization boundary.

## 2026-11-28 — PWA-first revision

- Push subscription creation establishes that a browser registered a delivery endpoint. Production remote delivery requires separate evidence that the device actually displayed the notification. See [ADR 0009](adr/README.md#0009--nextjs-pwa-first-functional-mvp) for the reported experiment results.

## 2026-11-28 — Frozen MVP scaffold

- App Router files define URLs and metadata. Feature folders house the screens so their responsibilities stay visible when the routes gain authentication.
- A manifest and icons provide installation metadata. Mobile installation needs device verification over HTTPS, and authenticated data must stay out of service worker caches.

## Supabase integration foundation

- The browser and server Supabase clients use the same publishable key and cookie-backed user session. The Next.js Proxy refreshes cookies on workspace requests. PostgreSQL RLS makes the record-level decisions using the caller's database role assignment and record ownership.

## Phone authentication and invitations

- Phone/password sign-in establishes identity. A database-backed role and active enrollment determine workspace access. The admin client stays separate from the signed-in query path.
- An invitation link carries a bearer secret. Storing only its digest limits exposure from database reads, and terminal database state prevents replay after use.

- The public phone field uses a national format while Supabase and invitation identities use E.164. Sharing the format rule between the browser and server keeps validation consistent without changing stored identities.

## Researcher dashboard and invitation issuance

- Database sequences allocate subject numbers safely across concurrent requests. A unique constraint handles duplicate mobile enrollment, and one transaction keeps the pending participant and its invitation together.
- The dashboard reads through the signed-in client's RLS permissions. Invitation issuance uses a narrow database function because the related writes must commit together and invitation rows stay private.

## Patient invitation redemption

- A database claim prevents concurrent account provisioning. Supabase Auth and PostgreSQL use separate transactions, so an uncertain Auth result leaves the claim locked for review instead of allowing a retry to create a second account.
- A successfully claimed invitation creates an account with pending enrollment. Account creation, consent, and identity verification are distinct events.

## Participant onboarding and approval

- Enrollment status answers whether a patient can participate. Onboarding stage answers what needs to happen next. A generated stage derives the dashboard label without duplicating the lifecycle state.
- Identity verification and approval are assigned-researcher actions. The database locks the row and enforces consent and audit requirements before activation.

## Source-backed demonstration workflows

- Consent, identity verification, and activation are separate events. The accepted consent record points to an immutable document version.
- Episode IDs identify diary entries. Batch IDs prevent retry duplicates without restricting how many episodes a patient can record on one date.
- The workbook keeps raw answers and derived summaries separate. The database rechecks the researcher’s assigned active cohort before issuing the download.

## 2026-11-30 — Stabilizing enrollment against the deployed schema

Compare migration history and database function permissions before changing an enrollment flow. The deployed schema treats consent, identity verification and activation as separate events. UI redirects follow those events, and the database enforces ownership and activation prerequisites. Build hosted invitation links from the configured server origin so a request host cannot select the destination.

## 2026-11-30 — Consent retries after automatic activation

A retry can arrive after the first request commits and changes enrollment from pending to active. The consent RPC keeps its row lock and accepts a retry only when the authenticated patient, document and recorded acceptance match. The unique decision key and stored timestamps preserve a single audit event.
