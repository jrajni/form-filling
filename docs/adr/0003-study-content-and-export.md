# 0003 — Versioned study content and CSV

Status: Superseded by [ADR 0006](0006-versioning-and-excel.md)  
Date: 2026-11-25

## Context

Study instruments and schedules are pending. Research exports need stable identifiers across time and languages.

## Decision

Associate assessments and submissions with explicit instrument versions and stable field IDs. Store the collection locale. Use neutral placeholder fields for the demo and supply clinical text and scoring through approved study content. Start with UTF-8 CSV and a documented column contract, then revisit XLSX if the analysis workflow requires workbook features.

## Alternatives and consequences

Hard-coded form text would speed a single demo but make translated or amended instruments harder to trace. XLSX supports workbook structure but adds implementation and testing overhead. The CSV path still requires a verified Excel import, explicit handling of missing values, and safe treatment of formula-capable cells.
