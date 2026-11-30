# 0004 — Authenticated storage for the MVP

Status: Superseded by [ADR 0005](0005-expo-first.md) and [ADR 0007](0007-supabase-access.md)  
Date: 2026-11-25

## Context

A functional study needs durable multi-user records and study-scoped permissions. Hosting terms and institutional requirements are pending.

## Decision

Plan for Supabase Auth and PostgreSQL, with versioned migrations, narrowly scoped membership policies, and trusted export and administration operations. Confirm institutional requirements, operational readiness, and costs before selecting the deployment and onboarding participants.

## Alternatives and consequences

A custom API and managed PostgreSQL would provide more control over the service boundary and add backend operations. Supabase reduces the components the team maintains directly and makes database authorization design and policy tests essential. [Supabase row-level security guide](https://supabase.com/docs/guides/database/postgres/row-level-security)
