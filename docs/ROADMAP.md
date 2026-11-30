# Implementation roadmap

The functional demonstration target is December 1, 2026. Use synthetic data. Follow the milestone workflow in [AGENTS.md](../AGENTS.md).

| Milestone | Objective | Exit evidence |
| --- | --- | --- |
| 1. PWA scaffold | Set up Next.js App Router, TypeScript, pnpm, ESLint, Mantine, a responsive shell, and installation metadata. | Local development server and production build verified. |
| 2. Identity and access | Add phone/password sign-in, role routing, participant lifecycle and invitation schema. Review synthetic account provisioning. | Synthetic accounts can sign in and role and ownership isolation checks pass. |
| 3. Episode diary | Map the research PDF, then implement episode entry, history, and details. | Approved fields round-trip and multiple same-day episodes remain distinct. |
| 4. Researcher workflows and demonstration | Implement invite issuance and redemption, list accounts, review records and summaries, and export Excel. Verify target devices. | End-to-end synthetic workflow runs, export matches its scope, and installation is checked on Android and iOS. |

Real-data readiness requires the [clinical and institutional decisions](FUNCTIONAL_REQUIREMENTS.md#remaining-clinical-decisions-and-readiness).
