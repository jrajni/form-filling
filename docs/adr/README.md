# Architecture decision records

| Record | Status |
| --- | --- |
| [0009 — Next.js PWA-first functional MVP](#0009--nextjs-pwa-first-functional-mvp) | Accepted |
| [0005 — Expo-first functional MVP](0005-expo-first.md) | Superseded by 0009 |
| [0006 — Versioned research content and Excel exports](0006-versioning-and-excel.md) | Accepted |
| [0007 — Supabase access from the first persistent slice](0007-supabase-access.md) | Accepted |
| [0008 — Native local reminders and future push channels](0008-notification-channels.md) | Superseded by 0009 |
| [0001 — Web prototype before native expansion](0001-web-first.md) | Superseded by 0005 |
| [0002 — Workspace and data boundaries](0002-workspace-and-data-boundaries.md) | Superseded by 0005 |
| [0003 — Versioned study content and CSV](0003-study-content-and-export.md) | Superseded by 0006 |
| [0004 — Authenticated storage for the MVP](0004-mvp-storage.md) | Superseded by 0005 and 0007 |

Record context, rationale, alternatives, and consequences. Preserve superseded records and link the decisions that replace them.

## 0009 — Next.js PWA-first functional MVP

Status: Accepted  
Date: 2026-11-28  
Supersedes [0005](0005-expo-first.md) and [0008](0008-notification-channels.md).

**Context and decision.** Following researcher discussion, the headache diary is driven by episodes. The revised MVP drops compulsory daily questionnaires and the 8 AM notification. Use a single Next.js PWA and TypeScript modular monolith for the functional product. Retain [Supabase Auth, PostgreSQL, and RLS](0007-supabase-access.md). Defer push, background scheduling, and native development.

**Rationale and trade-offs.** Native scheduled reminders were a reason to prioritize Expo. With those reminders deferred, one browser-based delivery path serves mobile participants and desktop researchers without native builds or developer memberships. Keeping Expo-first or maintaining both apps would retain native delivery options and introduce device and release work ahead of current needs. The PWA still needs installation and authenticated workflow checks on target devices. This decision carries forward durable authentication and submissions from the earlier functional MVP.

**PushLab evidence reported by the team.** The separate experiment verified desktop Web Push, HTTPS deployment, iOS PWA installation, iOS local notifications, and push subscription creation. Production remote delivery remains unresolved. These observations concern PushLab. PhysioResearch device and deployment checks are pending.

### 2026-11-28 — Frozen demonstration scope

The [frozen MVP scope](../FUNCTIONAL_REQUIREMENTS.md) narrows ADR 0009 to one English-language, episode-diary study with one researcher account. The App Router shell uses Mantine. React Hook Form and Zod belong to the diary implementation milestone. The [research content and Excel decision](0006-versioning-and-excel.md) continues to guide Excel exports, with remaining instruments deferred.

### Phone authentication and controlled enrollment

The [authentication requirements](../PRD.md#authentication-and-activation) refine ADR 0007. Use Supabase phone/password sign-in and researcher-controlled enrollment to support mobile access within the zero messaging budget. Keep roles in database-managed profiles and retain the assigned researcher’s manual identity verification capability. This approach requires an assisted recovery process and researcher MFA before clinical use.

### 2026-11-30 — Synthetic demonstration enrollment

For the synthetic demonstration, consent activates the patient’s linked enrollment automatically. This supersedes the separate researcher activation step for the demonstration. The database requires the patient’s attributed acceptance against versioned consent and records activation in the same transaction. Researcher identity verification and its audit history remain available. Institutional approval of this enrollment workflow remains required for clinical use.
