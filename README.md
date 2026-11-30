# PhysioResearch

PhysioResearch is a reusable healthcare research data collection platform for physiotherapists and PhD scholars. Its first use case is a migraine physiotherapy study with 100–500 participants. The platform will support English-language episode diaries, researcher summaries, and Excel exports.

## Run locally

Use Node.js 22 and pnpm 10. Run `pnpm install`, then `pnpm dev` and open `http://localhost:3000`. Run `pnpm lint`, `pnpm typecheck`, and `pnpm build` to check the scaffold.

## Current stage

The December 1, 2026 demonstration targets a functional MVP with persistent submissions and authenticated synthetic accounts. A single Next.js PWA serves participants on mobile and researchers on responsive web. Supabase Auth and PostgreSQL provide the backend. Development and stakeholder testing use fictional records until the institution validates clinical, privacy, and security requirements. The initial additional budget is zero. See [project status](PROJECT_STATUS.md) for the implementation gate.

| Document | Use |
| --- | --- |
| [Project status](PROJECT_STATUS.md) | Current stage, approval gate, and blockers |
| [Functional requirements](docs/FUNCTIONAL_REQUIREMENTS.md) | Source PDF mapping, requirements, validation, and open decisions |
| [Architecture](docs/ARCHITECTURE.md) | Proposed system, data boundaries, and security |
| [User flows](docs/USER_FLOWS.md) | Participant and researcher journeys |
| [Roadmap](docs/ROADMAP.md) | Implementation order and milestone checks |
| [Architecture decisions](docs/adr/README.md) | Decision rationale and trade-offs |
| [Learning log](docs/LEARNING_LOG.md) | Engineering concepts and review notes |
| [Contributor instructions](AGENTS.md) | Development and documentation workflow |

## Supabase development setup

Follow the [development authentication setup](docs/AUTH_SETUP.md) for project settings, migration order, synthetic account provisioning, and access checks. Run `pnpm supabase:check` to check Auth reachability without printing credentials.
