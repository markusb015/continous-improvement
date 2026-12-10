# Ticket Audit

A browser-based tool for testing built-in alert-classification keyword rules against resolved-ticket exports.

## UI styling

The interface uses Tailwind CSS v4 utility classes with the Tailwind Browser Play CDN for this lightweight static prototype. The custom `styles.css` contains only component-specific table, modal, diagnostic, and interaction styling.

Tailwind's Play CDN is intended for development/prototyping, not production. For a production build, compile Tailwind locally and replace the Play CDN script with a generated static stylesheet. See the [Tailwind CLI installation guide](https://tailwindcss.com/docs/installation/tailwind-cli).

## Workflow

1. Upload one resolved-ticket workbook.
2. The application applies its built-in alert types and subject + description keyword pairs.
3. Run the classification audit and review ticket-level matches, overlaps, and field-level near misses.
4. Export the report workbook.

## Classification rules

The rules are built into `script.js`; no separate rules workbook is required. Multiple rows can define alternative keyword pairs for one alert type. A pair matches only when its subject keyword is found in the ticket Subject AND its description keyword is found in the ticket Description. Optional exclusion keywords suppress a pair when the exclusion phrase is found in its specified field.

A ticket is counted once per alert type even when multiple alternative pairs for that type match. Double and 3+ classifications count distinct alert types, not the number of pairs hit.

Matching is case-insensitive and normalizes Unicode compatibility forms, zero-width characters, common whitespace, and punctuation before phrase matching. Original ticket text is retained in the exported report.

## Ticket workbook format

The ticket export format uses row 9 as the header; rows 1–8 are ignored and ticket data starts on row 10. The required fields are `RequestID`, `Subject`, and `Description`.

## Report workbook

The exported workbook contains Summary, Ticket Classifications, Rule Pair Diagnostics, Rule Performance, Multiple Classifications, and No Match sheets. Files are processed locally in the browser.
