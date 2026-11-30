# 0006 — Versioned research content and Excel exports

Status: Accepted  
Date: 2026-11-25  
Supersedes [0003](0003-study-content-and-export.md).

Keep stable field identifiers and retain the instrument version and collection locale with every response. Version consent independently. Use approved clinical text and scoring and keep scoring independent of UI and persistence.

Deliver a pseudonymized Excel workbook, with ExcelJS and alternatives subject to compatibility evaluation. CSV has lower implementation overhead and fewer workbook features. A client workbook generated from server-authorized rows can avoid extra infrastructure. Server-side generation may be preferable if browser memory, library compatibility, or policy requires it. Verify authorized scope, audit, cell types, multilingual content, missing values, and protection from spreadsheet formulas before release.
