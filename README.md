# Ticket Audit

A browser-based tool for testing subject + description keyword rules against resolved-ticket exports.

## Workflow

1. Upload a keyword rules workbook or use the built-in sample rules.
2. Upload a resolved-ticket workbook. The ticket export format uses row 9 as the header; rows 1–8 are ignored.
3. Run the classification audit and review ticket-level matches, overlaps, and field-level near misses.
4. Export the report workbook.

## Rule format

A keyword rules workbook supports these columns:

- `Type`
- `Subject Keyword`
- `Description Keyword`
- `Exclude Subject Keyword` (optional)
- `Exclude Description Keyword` (optional)

Each row is one alternative rule pair. Repeat the same `Type` on multiple rows to add alternatives for one alert type. A pair matches only when its subject keyword is found in the ticket Subject AND its description keyword is found in the ticket Description. If an optional exclusion keyword is present in its specified field, that pair is suppressed.

A ticket is counted once per alert type even when multiple alternative pairs for that type match. Double and 3+ classifications count distinct alert types, not the number of pairs hit.

Matching is case-insensitive and normalizes Unicode compatibility forms, zero-width characters, common whitespace, and punctuation before phrase matching. Original ticket text is retained in the exported report.

## Built-in rules

The sample rules have been adjusted against the committed July–September 2026 ticket extract. The starter set contains 21 alert types and 24 alternative keyword pairs. Rules with no evidence in that extract are retained but not broadened without sample support.

## Report workbook

The exported workbook contains:

- **Summary** — overall results and per-alert-type coverage.
- **Ticket Classifications** — every ticket, unique alert types, matched pairs, and field diagnostics.
- **Rule Pair Diagnostics** — subject-only, description-only, complete-pair, and exclusion counts per pair.
- **Rule Performance** — per-alert-type performance.
- **Multiple Classifications** — tickets matching more than one distinct alert type.
- **No Match** — tickets with no completed pair match and their near-miss diagnostics.

Files are parsed and reports are generated in the user's browser. Workbook contents are not transmitted to a server.
