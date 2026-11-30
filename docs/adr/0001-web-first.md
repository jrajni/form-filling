# 0001 — Web prototype before native expansion

Status: Superseded by [ADR 0005](0005-expo-first.md)  
Date: 2026-11-25

## Context

Researchers need a shareable demo for Android and iOS with zero incremental infrastructure expense.

## Decision

Start with a statically exported Next.js app and test PWA behavior on both platforms. Add an Expo participant slice after web workflow review.

## Alternatives and consequences

Starting with Expo would surface native constraints sooner and require earlier device and distribution setup. A server-backed web prototype would enable shared sessions and require an operating environment. Static delivery supports review by URL, with device-local demo state and PWA behavior verified independently. Choose hosting after verifying cost and access terms. [Next.js static export guide](https://nextjs.org/docs/app/guides/static-exports)
