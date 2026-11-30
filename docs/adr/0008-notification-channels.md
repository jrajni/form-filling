# 0008 — Native local reminders and future push channels

Status: Superseded by [ADR 0009](README.md#0009--nextjs-pwa-first-functional-mvp)  
Date: 2026-11-25

Use expo-notifications to schedule recurring local reminders in the MVP. Keep reminder intent and time policy in application logic and perform permission and scheduling operations through platform adapters. Add remote native push and Web Push later with separate capabilities, permission checks, and delivery tests. Keep notification content generic.

A server timer could coordinate reminders across devices but would add infrastructure and a network dependency to daily reminders that the OS can schedule locally. A web-only approach would depend on browser and installation support for push. Native scheduling requires device-level reconciliation and tests for permission changes, offline delivery, device restart, and time changes. See [ADR 0009](README.md#0009--nextjs-pwa-first-functional-mvp) for the revised scope.
