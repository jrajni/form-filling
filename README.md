# PhysioResearch

PhysioResearch is a reusable healthcare research data collection platform for physiotherapists and PhD scholars. Its first use case is a migraine physiotherapy study with 100–500 participants. The platform will support multilingual questionnaires and headache diaries, longitudinal assessments, researcher dashboards, and Excel-compatible exports.

## Current stage

The first release is a functional MVP with real authentication and persistent submissions. A single React Native and Expo application targets Android and iOS, with Expo Web for responsive researcher workflows and an installable PWA channel. Supabase Auth and PostgreSQL provide the backend. Development and stakeholder testing use fictional records until the institution validates clinical, privacy, and security requirements. The initial additional budget is zero. See [project status](PROJECT_STATUS.md) for the implementation gate.

| Document | Use |
| --- | --- |
| [Project status](PROJECT_STATUS.md) | Current stage, approval gate, and blockers |
| [Product requirements](docs/PRD.md) | Scope, acceptance criteria, and study decisions |
| [Architecture](docs/ARCHITECTURE.md) | Proposed system, data boundaries, and security |
| [User flows](docs/USER_FLOWS.md) | Participant, researcher, and administrator journeys |
| [Roadmap](docs/ROADMAP.md) | Implementation order and milestone checks |
| [Architecture decisions](docs/adr/README.md) | Decision rationale and trade-offs |
| [Learning log](docs/LEARNING_LOG.md) | Engineering concepts and review notes |
| [Contributor instructions](AGENTS.md) | Development and documentation workflow |
