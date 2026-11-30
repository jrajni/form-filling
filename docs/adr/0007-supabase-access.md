# 0007 — Supabase access from the first persistent slice

Status: Accepted  
Date: 2026-11-25  
Supersedes [0004](0004-mvp-storage.md).

Use Supabase Auth and PostgreSQL from the first authenticated collection slice. Version migrations, model study memberships explicitly, enforce RLS, and use trusted operations for privileged changes and export access. Keep privileged credentials server-side. Develop with fictional records and require separate approvals and recovery evidence before real data processing.

A custom API and managed PostgreSQL would offer a separately controlled service boundary with more operational work. Supabase consolidates services while making policy design, session handling, quota validation, and provider approval part of release readiness.
