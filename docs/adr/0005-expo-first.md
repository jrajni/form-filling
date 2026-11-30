# 0005 — Expo-first functional MVP

Status: Superseded by [ADR 0009](README.md#0009--nextjs-pwa-first-functional-mvp)  
Date: 2026-11-25  
Supersedes [0001](0001-web-first.md) and [0002](0002-workspace-and-data-boundaries.md), and updates the delivery timing of [0004](0004-mvp-storage.md).

## Context and decision

The first release needs durable authenticated workflows, early iOS and Android compatibility, native daily reminders, and a desktop research interface. Use a single Expo application with Expo Router, strict TypeScript, Expo Web, and Supabase from the first persistent slice. Use pnpm in a single package and organize the application as a feature-based modular monolith. Use platform adapters for native and web differences. Expo Web supplies a responsive interface and supplemental installable PWA.

## Alternatives and trade-offs

Next.js first would simplify a browser-only demonstration but defer native integration, distribution, and device validation. Parallel Next.js and Expo apps could optimize each surface with additional navigation, feature integration, and release maintenance. The single Expo app brings native testing forward and shares core workflows. It requires deliberate validation of desktop ergonomics, PWA behavior, storage, notifications, and workbook generation. Revisit a separate Next.js app if an Expo Web requirement remains unmet after evaluation.

## Open distribution constraints

Direct Android release needs a signed APK and a cohort-appropriate verification path. The free limited verification option covers 20 devices. Check applicability, account ownership, and cost before choosing the release path. Broad iOS native distribution depends on Apple's requirements and budget. Use web installation as an interim iOS channel and maintain native compatibility with device testing. See [distribution and cost](../ARCHITECTURE.md#distribution-and-cost).
