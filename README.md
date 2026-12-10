# Ticket Audit

A browser-based tool for testing built-in alert-classification keyword rules against resolved-ticket exports.

## Workflow

1. Upload one resolved-ticket workbook.
2. The application uses its built-in 21 alert types and 24 subject + description keyword pairs.
3. Run the classification audit and review ticket-level matches, overlaps, and field-level near misses.
4. Export the report workbook.

## Classification rules

The current rules are built into `script.js`; no separate rules workbook is required. Multiple rows can define alternative keyword pairs for one alert type. A pair matches only when its subject keyword is found in the ticket Subject AND its description keyword is found in the ticket Description. Optional exclusion keywords suppress a pair when the exclusion phrase is found in its specified field.

A ticket is counted once per alert type even when multiple alternative pairs for that type match. Double and 3+ classifications count distinct alert types, not the number of pairs hit.

Matching is case-insensitive and normalizes Unicode compatibility forms, zero-width characters, common whitespace, and punctuation before phrase matching. Original ticket text is retained in the exported report.

## Ticket workbook format

The ticket export format uses row 9 as the header; rows 1–8 are ignored and ticket data starts on row 10. The required fields are `RequestID`, `Subject`, and `Description`.

## Report workbook

The exported workbook contains:

- **Summary** — overall results and per-alert-type coverage.
- **Ticket Classifications** — every ticket, unique alert types, matched pairs, and field diagnostics.
- **Rule Pair Diagnostics** — subject-only, description-only, complete-pair, and exclusion counts per pair.
- **Rule Performance** — per-alert-type performance.
- **Multiple Classifications** — tickets matching more than one distinct alert type.
- **No Match** — tickets with no completed pair match and their near-miss diagnostics.

Files are parsed and reports are generated in the user's browser. Workbook contents are not transmitted to a server.
