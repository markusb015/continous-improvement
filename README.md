# Ticket Audit

A static browser-based tool for validating alert-classification keyword pairs against resolved IT tickets.

## Run locally

Open `index.html` in a modern browser, or serve the folder with any static web server. The page loads SheetJS 0.20.3 from the official SheetJS CDN to read uploaded workbooks and export the audit report.

## Workflow

1. The 21 sample rules from the reference slides are loaded by default.
2. Optionally upload a keyword-rule workbook to replace the built-in rules. The first worksheet must contain a `Type` column plus either:
   - `Subject Keyword` and `Description Keyword` columns; or
   - a `Keyword` column whose values use `subject keyword + description keyword`.
3. Upload the resolved-ticket workbook. The first worksheet is used. Rows 1–8 are ignored, row 9 is the header row, and data begins on row 10. Required columns are `RequestID`, `Subject`, and `Description` (header matching is case-insensitive and ignores spaces/punctuation).
4. Run the audit and review single matches, double classifications, 3+ classifications, and non-matches.
5. Download the Excel report.

## Matching behavior

A rule matches only when both conditions are true:

- The normalized ticket Subject contains that rule's Subject Keyword.
- The normalized ticket Description contains that rule's Description Keyword.

Matching is case-insensitive, ignores differences in repeated whitespace, and uses substring/phrase matching. Each ticket can match more than one alert type; overlaps are intentionally retained and reported rather than hidden by rule order.

## Exported report sheets

- **Summary** — ticket totals, match rates, classification counts, and rule-level counts.
- **Ticket Classifications** — every source ticket with its classification result and matched pairs.
- **Rule Performance** — matched, exclusive, overlapping, and coverage counts for each rule.
- **Multiple Classifications** — all tickets matched by two or more rules.
- **No Match** — all tickets not matched by any rule.

Files are parsed and reports are generated in the user's browser. This static implementation does not transmit workbook contents to a server.