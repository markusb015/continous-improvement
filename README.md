# Ticket Audit

A browser-based tool for validating subject + description keyword rules against resolved-ticket exports.

## Workflow

1. Upload a resolved-ticket workbook.
2. The application applies its built-in 25 alert types and 47 subject + description keyword pairs.
3. Run the classification audit and review ticket-level matches, overlaps, and field-level near misses.
4. Export the report workbook.

## Classification rules

The rules are built into `script.js`; no separate rules workbook is required. Multiple rows can define alternative keyword pairs for one alert type. A pair matches only when its subject keyword is found in the ticket Subject AND its description keyword is found in the ticket Description. Optional exclusion keywords suppress a pair when the exclusion phrase is found in its specified field.

A ticket is counted once per alert type even when multiple alternative pairs for that type match. Double and 3+ classifications count distinct alert types, not the number of pairs hit.

Matching is case-insensitive and normalizes Unicode compatibility forms, zero-width characters, common whitespace, and punctuation before phrase matching. Original ticket text is retained in the exported report.

## Rule tuning notes

The current built-in set incorporates additional alert patterns found in the full resolved-ticket export and the separate `no match.xlsx` review set. These include interface utilization, firewall VPN/device alerts, disk and service alerts, DIP integration failures, Azure backup tiering, telephony, AP/switch availability, expanded Site24x7 patterns, a Spanish-language restart message, Silver EdgeConnect/Silver Peak SD-WAN availability alternatives, and a degraded Azure Backup Failure email alternative.

A generic network-device fallback was deliberately not added: testing it against the full resolved-ticket workbook created overlaps with more specific firewall/SDWAN classifications. Tickets that do not have a sufficiently specific pair remain unmatched rather than being force-classified.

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
