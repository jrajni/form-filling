# 0002 — Workspace and data boundaries

Status: Superseded by [ADR 0005](0005-expo-first.md)  
Date: 2026-11-25

## Context

Web and native clients will need common collection rules. The initial demo needs predictable workflows with fictional data.

## Decision

Use a TypeScript pnpm workspace. Keep React Hook Form state in feature UI, Zod validation at inputs, and domain operations in plain TypeScript. Put persistence behind feature-oriented mock repositories. Start with deterministic fixtures and resettable browser persistence. Extract shared packages when the Expo slice identifies actual reuse.

## Alternatives and consequences

Component-local state alone is simpler for isolated screens but complicates end-to-end demo flows. A shared backend would allow cross-device review and bring forward provisioning and authentication. The mock approach keeps the prototype self-contained. Introducing the authenticated adapter will still require changes for sessions, authorization, retries, and concurrency.
