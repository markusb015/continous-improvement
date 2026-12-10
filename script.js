(() => {
  "use strict";

  const DEFAULT_RULES = [
    { type: "CPU alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "CPU Utilization" },
    { type: "Memory alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Memory Utilization" },
    { type: "Disk alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Server Free Disk Space" },
    { type: "Partition Alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Partition Details" },
    { type: "Server Availability", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "Server Probable device failure" },
    { type: "Firewall Availability", subjectKeyword: "OPM Network Availability", descriptionKeyword: "Firewall Probable device failure" },
    { type: "SDWAN Availability", subjectKeyword: "OPM Network Infrastructure Devices", descriptionKeyword: "Category: SDWAN" },
    { type: "Interface Availability", subjectKeyword: "OPM Interface Network Devices", descriptionKeyword: "Interface util threshold violated" },
    { type: "Service Down", subjectKeyword: "OPM Infra Alerts: Service Down", descriptionKeyword: "Windows NT Service" },
    { type: "License Activation", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "License Activation" },
    { type: "Server Restart", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "initiated the restart of computer" },
    { type: "Server Shutdown", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "Shutdown" },
    { type: "Site24x7 Alert", subjectKeyword: "[Site24x7]", descriptionKeyword: "Monitor status Down" },
    { type: "Azure Delete Backup Data", subjectKeyword: "Azure Monitor Alert", descriptionKeyword: "Delete Backup Data" },
    { type: "Azure Backup Failure", subjectKeyword: "Azure Monitor Alert", descriptionKeyword: "Backup Failure" },
    { type: "Azure Replication Health", subjectKeyword: "Azure Monitor Alert", descriptionKeyword: "Replication health changed to Critical" },
    { type: "DIP Failure", subjectKeyword: "[PROD] Integration failure alert", descriptionKeyword: "Failed executions" },
    { type: "DIP Gone Silent – Proxy", subjectKeyword: "[PROD] ALERT: proxy", descriptionKeyword: "has not returned a response" },
    { type: "DIP Gone Silent", subjectKeyword: "[PROD] ALERT", descriptionKeyword: "has gone silent" },
    { type: "Azure Backup Non-Compliance", subjectKeyword: "Azure backup non-compliance", descriptionKeyword: "not compliant with the backup requirement" },
    { type: "Azure VM Without NSG", subjectKeyword: "Azure VM Without NSG", descriptionKeyword: "Network Security Group (NSG)" }
  ];

  const PAGE_SIZE = 50;
  const state = {
    rules: DEFAULT_RULES.map((rule) => ({ ...rule })),
    tickets: [],
    results: [],
    ruleFileName: "Built-in sample rules",
    ticketFileName: "",
    activeFilter: "all",
    search: "",
    page: 1,
    hasReport: false
  };

  const $ = (selector) => document.querySelector(selector);
  const elements = {
    rulesFile: $("#rules-file"),
    ticketsFile: $("#tickets-file"),
    rulesStatus: $("#rules-status"),
    ticketsStatus: $("#tickets-status"),
    rulesDot: $("#rules-status").previousElementSibling,
    ticketsDot: $("#tickets-dot"),
    runButton: $("#run-audit"),
    reportSection: $("#report-section"),
    resultSearch: $("#result-search"),
    resultFilters: [...document.querySelectorAll(".filter-tab")],
    ruleResults: $("#rule-results"),
    ticketResults: $("#ticket-results"),
    emptyResults: $("#empty-results"),
    toast: $("#toast")
  };
  let toastTimer = null;

  function showToast(message, duration = 3200) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => elements.toast.classList.remove("show"), duration);
  }

  function normalizeText(value) {
    return String(value ?? "")
      .normalize("NFKC")
      .toLocaleLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeHeader(value) {
    return normalizeText(value).replace(/[^a-z0-9]/g, "");
  }

  function cellText(value) {
    if (value === null || value === undefined) return "";
    return String(value).trim();
  }

  function getSheetRows(workbook, sheetName) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) throw new Error(`Could not read worksheet "${sheetName}".`);
    return XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: true
    });
  }

  function findHeaderIndex(headerMap, names) {
    for (const name of names) {
      const index = headerMap.get(normalizeHeader(name));
      if (index !== undefined) return index;
    }
    return -1;
  }

  function isNonEmptyRow(row) {
    return Array.isArray(row) && row.some((value) => cellText(value) !== "");
  }

  function parseTicketWorkbook(workbook, fileName) {
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("The ticket workbook does not contain a worksheet.");
    const rows = getSheetRows(workbook, sheetName);
    const headerRowIndex = 8; // Excel row 9. Rows 1–7 are report metadata; row 8 is blank.
    const headerRow = rows[headerRowIndex] || [];
    const headers = headerRow.map(cellText);
    const headerMap = new Map();
    headers.forEach((header, index) => {
      const key = normalizeHeader(header);
      if (key && !headerMap.has(key)) headerMap.set(key, index);
    });

    const requestIndex = findHeaderIndex(headerMap, ["RequestID", "Request ID", "Ticket ID", "Request Number"]);
    const subjectIndex = findHeaderIndex(headerMap, ["Subject", "Ticket Subject"]);
    const descriptionIndex = findHeaderIndex(headerMap, ["Description", "Ticket Description"]);
    const technicianIndex = findHeaderIndex(headerMap, ["Technician", "Assigned To", "Assignee"]);

    const missing = [];
    if (requestIndex < 0) missing.push("RequestID");
    if (subjectIndex < 0) missing.push("Subject");
    if (descriptionIndex < 0) missing.push("Description");
    if (missing.length) {
      throw new Error(`Expected headers on Excel row 9. Missing: ${missing.join(", ")}.`);
    }

    const tickets = [];
    for (let index = headerRowIndex + 1; index < rows.length; index += 1) {
      const row = rows[index] || [];
      if (!isNonEmptyRow(row)) continue;
      const values = headers.map((_, columnIndex) => cellText(row[columnIndex]));
      const subject = cellText(row[subjectIndex]);
      const description = cellText(row[descriptionIndex]);
      if (!subject && !description && !cellText(row[requestIndex])) continue;
      tickets.push({
        excelRow: index + 1,
        requestId: cellText(row[requestIndex]) || `Row ${index + 1}`,
        subject,
        description,
        technician: technicianIndex >= 0 ? cellText(row[technicianIndex]) : "",
        values,
        headers
      });
    }

    if (!tickets.length) {
      throw new Error("No ticket records were found below the row 9 headers. Ticket data should start on row 10.");
    }

    return { tickets, headers, sheetName, fileName };
  }

  function parseCombinedKeyword(value) {
    const text = cellText(value);
    const separatorIndex = text.indexOf("+");
    if (separatorIndex < 0) return null;
    const subjectKeyword = text.slice(0, separatorIndex).trim();
    const descriptionKeyword = text.slice(separatorIndex + 1).trim();
    if (!subjectKeyword || !descriptionKeyword) return null;
    return { subjectKeyword, descriptionKeyword };
  }

  function parseRulesWorkbook(workbook) {
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("The rules workbook does not contain a worksheet.");
    const rows = getSheetRows(workbook, sheetName);
    let headerInfo = null;

    for (let rowIndex = 0; rowIndex < Math.min(rows.length, 30); rowIndex += 1) {
      const headerMap = new Map();
      (rows[rowIndex] || []).forEach((value, columnIndex) => {
        const key = normalizeHeader(value);
        if (key && !headerMap.has(key)) headerMap.set(key, columnIndex);
      });
      const typeIndex = findHeaderIndex(headerMap, ["Type", "Alert Type", "Classification"]);
      const subjectIndex = findHeaderIndex(headerMap, ["Subject Keyword", "Subject Filter", "Subject Term"]);
      const descriptionIndex = findHeaderIndex(headerMap, ["Description Keyword", "Description Filter", "Description Term"]);
      const combinedIndex = findHeaderIndex(headerMap, ["Keyword", "Keywords", "Keyword Pair", "Filter Keywords"]);
      if (typeIndex >= 0 && ((subjectIndex >= 0 && descriptionIndex >= 0) || combinedIndex >= 0)) {
        headerInfo = { rowIndex, typeIndex, subjectIndex, descriptionIndex, combinedIndex };
        break;
      }
    }

    if (!headerInfo) {
      throw new Error("Rules workbook needs a Type column and either Subject Keyword + Description Keyword columns, or one Keyword column formatted as subject keyword + description keyword.");
    }

    const parsedRules = [];
    const invalidRows = [];
    const seen = new Set();
    for (let index = headerInfo.rowIndex + 1; index < rows.length; index += 1) {
      const row = rows[index] || [];
      if (!isNonEmptyRow(row)) continue;
      const type = cellText(row[headerInfo.typeIndex]);
      let subjectKeyword = "";
      let descriptionKeyword = "";

      if (headerInfo.subjectIndex >= 0 && headerInfo.descriptionIndex >= 0) {
        subjectKeyword = cellText(row[headerInfo.subjectIndex]);
        descriptionKeyword = cellText(row[headerInfo.descriptionIndex]);
      } else {
        const pair = parseCombinedKeyword(row[headerInfo.combinedIndex]);
        if (pair) {
          subjectKeyword = pair.subjectKeyword;
          descriptionKeyword = pair.descriptionKeyword;
        }
      }

      if (!type || !subjectKeyword || !descriptionKeyword) {
        invalidRows.push(index + 1);
        continue;
      }

      const uniqueKey = [normalizeText(type), normalizeText(subjectKeyword), normalizeText(descriptionKeyword)].join("||");
      if (seen.has(uniqueKey)) continue;
      seen.add(uniqueKey);
      parsedRules.push({ type, subjectKeyword, descriptionKeyword });
    }

    if (!parsedRules.length) {
      throw new Error("No valid keyword rules were found. Each rule needs a type, a subject keyword, and a description keyword.");
    }

    return { rules: parsedRules, invalidRows };
  }

  async function readWorkbookFile(file) {
    if (!window.XLSX) {
      throw new Error("The Excel reader could not load. Check your internet connection and refresh the page.");
    }
    const arrayBuffer = await file.arrayBuffer();
    return XLSX.read(arrayBuffer, { type: "array", cellDates: false });
  }

  function updateRunButton() {
    elements.runButton.disabled = state.tickets.length === 0 || state.rules.length === 0;
  }

  async function handleRulesUpload(file) {
    if (!file) return;
    elements.rulesStatus.textContent = `Reading ${file.name}…`;
    elements.rulesDot.classList.remove("ready", "error");
    try {
      const workbook = await readWorkbookFile(file);
      const parsed = parseRulesWorkbook(workbook);
      state.rules = parsed.rules;
      state.ruleFileName = file.name;
      elements.rulesStatus.textContent = `${parsed.rules.length} rules loaded from ${file.name}${parsed.invalidRows.length ? ` · ${parsed.invalidRows.length} invalid row(s) skipped` : ""}`;
      elements.rulesDot.classList.add("ready");
      updateRunButton();
      if (state.hasReport) showToast("Rules updated. Run the audit again to refresh the report.");
      else showToast(`${parsed.rules.length} keyword rules loaded.`);
    } catch (error) {
      elements.rulesStatus.textContent = error.message;
      elements.rulesDot.classList.add("error");
      showToast("Could not load the rules workbook. See the rules upload message.", 4500);
    }
  }

  async function handleTicketsUpload(file) {
    if (!file) return;
    state.tickets = [];
    state.results = [];
    state.hasReport = false;
    elements.reportSection.hidden = true;
    elements.ticketsStatus.textContent = `Reading ${file.name}…`;
    elements.ticketsDot.classList.remove("ready", "error");
    updateRunButton();
    try {
      const workbook = await readWorkbookFile(file);
      const parsed = parseTicketWorkbook(workbook, file.name);
      state.tickets = parsed.tickets;
      state.ticketFileName = file.name;
      elements.ticketsStatus.textContent = `${parsed.tickets.length.toLocaleString()} ticket row(s) loaded · ${file.name}`;
      elements.ticketsDot.classList.add("ready");
      updateRunButton();
      showToast(`${parsed.tickets.length.toLocaleString()} resolved ticket row(s) loaded.`);
    } catch (error) {
      state.ticketFileName = "";
      elements.ticketsStatus.textContent = error.message;
      elements.ticketsDot.classList.add("error");
      updateRunButton();
      showToast("Could not load the ticket workbook. Check the file layout.", 4500);
    }
  }

  function classifyTickets(tickets, rules) {
    return tickets.map((ticket) => {
      const normalizedSubject = normalizeText(ticket.subject);
      const normalizedDescription = normalizeText(ticket.description);
      const matches = [];
      rules.forEach((rule, ruleIndex) => {
        const subjectMatches = normalizedSubject.includes(normalizeText(rule.subjectKeyword));
        const descriptionMatches = normalizedDescription.includes(normalizeText(rule.descriptionKeyword));
        if (subjectMatches && descriptionMatches) {
          matches.push({ ...rule, ruleIndex });
        }
      });

      let resultKey = "unmatched";
      let resultLabel = "No match";
      if (matches.length === 1) {
        resultKey = "single";
        resultLabel = "Single classification";
      } else if (matches.length === 2) {
        resultKey = "double";
        resultLabel = "Double classification";
      } else if (matches.length >= 3) {
        resultKey = "multiple";
        resultLabel = "3+ classifications";
      }

      return { ...ticket, matches, resultKey, resultLabel };
    });
  }

  function getMetrics(results) {
    return results.reduce((metrics, result) => {
      metrics.total += 1;
      metrics[result.resultKey] += 1;
      return metrics;
    }, { total: 0, single: 0, double: 0, multiple: 0, unmatched: 0 });
  }

  function calculateRulePerformance(results, rules) {
    return rules.map((rule, ruleIndex) => {
      const hits = results.filter((result) => result.matches.some((match) => match.ruleIndex === ruleIndex));
      const overlap = hits.filter((result) => result.matches.length > 1).length;
      return {
        ...rule,
        matched: hits.length,
        exclusive: hits.length - overlap,
        overlap,
        coverage: results.length ? (hits.length / results.length) * 100 : 0
      };
    });
  }

  function setText(selector, value) {
    $(selector).textContent = String(value);
  }

  function renderSummary() {
    const metrics = getMetrics(state.results);
    setText("#metric-total", metrics.total.toLocaleString());
    setText("#metric-single", metrics.single.toLocaleString());
    setText("#metric-double", metrics.double.toLocaleString());
    setText("#metric-multiple", metrics.multiple.toLocaleString());
    setText("#metric-unmatched", metrics.unmatched.toLocaleString());
    setText("#rule-count", `${state.rules.length} rules`);
    setText("#ticket-count", `${metrics.total.toLocaleString()} tickets`);
    setText("#report-meta", `${state.ticketFileName} · ${state.rules.length} rules · ${new Date().toLocaleString()}`);
    setText("#count-all", metrics.total.toLocaleString());
    setText("#count-single", metrics.single.toLocaleString());
    setText("#count-double", metrics.double.toLocaleString());
    setText("#count-multiple", metrics.multiple.toLocaleString());
    setText("#count-unmatched", metrics.unmatched.toLocaleString());
  }

  function createCell(row, text, className = "") {
    const cell = document.createElement("td");
    if (className) cell.className = className;
    cell.textContent = text;
    row.appendChild(cell);
    return cell;
  }

  function renderRulePerformance() {
    const performance = calculateRulePerformance(state.results, state.rules);
    elements.ruleResults.replaceChildren();
    performance.forEach((rule) => {
      const row = document.createElement("tr");
      createCell(row, rule.type);
      createCell(row, rule.subjectKeyword);
      createCell(row, rule.descriptionKeyword);
      createCell(row, rule.matched.toLocaleString(), "numeric");
      createCell(row, rule.overlap.toLocaleString(), "numeric");

      const coverageCell = document.createElement("td");
      coverageCell.className = "numeric";
      const track = document.createElement("span");
      track.className = "coverage-track";
      const fill = document.createElement("span");
      fill.className = "coverage-fill";
      fill.style.width = `${Math.min(100, rule.coverage)}%`;
      track.appendChild(fill);
      const percentage = document.createElement("span");
      percentage.textContent = `${rule.coverage.toFixed(1)}%`;
      coverageCell.append(track, percentage);
      row.appendChild(coverageCell);
      elements.ruleResults.appendChild(row);
    });
  }

  function getFilteredResults() {
    const query = normalizeText(state.search);
    return state.results.filter((result) => {
      const filterMatches = state.activeFilter === "all" || result.resultKey === state.activeFilter;
      if (!filterMatches) return false;
      if (!query) return true;
      const haystack = normalizeText([
        result.requestId,
        result.subject,
        result.description,
        result.technician,
        result.resultLabel,
        ...result.matches.flatMap((match) => [match.type, match.subjectKeyword, match.descriptionKeyword])
      ].join(" "));
      return haystack.includes(query);
    });
  }

  function makeResultBadge(result) {
    const badge = document.createElement("span");
    badge.className = `result-badge ${result.resultKey}`;
    badge.textContent = result.resultLabel;
    return badge;
  }

  function renderTicketResults() {
    const filtered = getFilteredResults();
    const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    state.page = Math.min(Math.max(1, state.page), pageCount);
    const start = (state.page - 1) * PAGE_SIZE;
    const currentPage = filtered.slice(start, start + PAGE_SIZE);
    elements.ticketResults.replaceChildren();
    elements.emptyResults.hidden = filtered.length !== 0;

    currentPage.forEach((result) => {
      const row = document.createElement("tr");
      createCell(row, result.requestId);
      const subjectCell = createCell(row, result.subject || "(No subject)");
      subjectCell.title = result.description || "No description";
      createCell(row, result.technician || "—");
      const badgeCell = document.createElement("td");
      badgeCell.appendChild(makeResultBadge(result));
      row.appendChild(badgeCell);

      const matchCell = document.createElement("td");
      if (result.matches.length) {
        const matchList = document.createElement("div");
        matchList.className = "match-list";
        result.matches.forEach((match) => {
          const item = document.createElement("div");
          item.className = "match-item";
          const name = document.createElement("strong");
          name.textContent = match.type;
          const terms = document.createElement("small");
          terms.textContent = `Subject: “${match.subjectKeyword}”  +  Description: “${match.descriptionKeyword}”`;
          item.append(name, terms);
          matchList.appendChild(item);
        });
        matchCell.appendChild(matchList);
      } else {
        const noMatch = document.createElement("span");
        noMatch.className = "no-match-text";
        noMatch.textContent = "No rule matched both the subject and description keywords.";
        matchCell.appendChild(noMatch);
      }
      row.appendChild(matchCell);
      elements.ticketResults.appendChild(row);
    });

    setText("#page-summary", filtered.length
      ? `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length.toLocaleString()} tickets`
      : "Showing 0 tickets");
    setText("#page-number", `${state.page} / ${pageCount}`);
    $("#prev-page").disabled = state.page <= 1;
    $("#next-page").disabled = state.page >= pageCount;
  }

  function renderReport() {
    state.results = classifyTickets(state.tickets, state.rules);
    state.hasReport = true;
    state.activeFilter = "all";
    state.search = "";
    state.page = 1;
    elements.resultSearch.value = "";
    elements.resultFilters.forEach((button) => button.classList.toggle("active", button.dataset.filter === "all"));
    renderSummary();
    renderRulePerformance();
    renderTicketResults();
    elements.reportSection.hidden = false;
    elements.reportSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function buildExportWorkbook() {
    const metrics = getMetrics(state.results);
    const rulePerformance = calculateRulePerformance(state.results, state.rules);
    const matchRate = metrics.total ? ((metrics.total - metrics.unmatched) / metrics.total) * 100 : 0;
    const stamp = new Date().toLocaleString();

    const workbook = XLSX.utils.book_new();
    const summaryRows = [
      ["Ticket Audit – Classification Report"],
      ["Source workbook", state.ticketFileName],
      ["Rules workbook", state.ruleFileName],
      ["Generated", stamp],
      ["Rule logic", "Subject contains Subject Keyword AND Description contains Description Keyword (case-insensitive)."],
      ["Ticket workbook parsing", "Rows 1–8 ignored; row 9 used as header; ticket data starts on row 10."],
      [],
      ["Classification result", "Ticket count", "% of all tickets"],
      ["Total tickets", metrics.total, metrics.total ? "100.0%" : "0.0%"],
      ["Single classification", metrics.single, metrics.total ? `${(metrics.single / metrics.total * 100).toFixed(1)}%` : "0.0%"],
      ["Double classification", metrics.double, metrics.total ? `${(metrics.double / metrics.total * 100).toFixed(1)}%` : "0.0%"],
      ["3+ classifications", metrics.multiple, metrics.total ? `${(metrics.multiple / metrics.total * 100).toFixed(1)}%` : "0.0%"],
      ["No match", metrics.unmatched, metrics.total ? `${(metrics.unmatched / metrics.total * 100).toFixed(1)}%` : "0.0%"],
      ["Tickets matched at least once", metrics.total - metrics.unmatched, `${matchRate.toFixed(1)}%`],
      [],
      ["Alert type", "Subject keyword", "Description keyword", "Matched tickets", "Exclusive matches", "Overlapping matches", "Coverage"]
    ];
    rulePerformance.forEach((rule) => summaryRows.push([
      rule.type, rule.subjectKeyword, rule.descriptionKeyword, rule.matched,
      rule.exclusive, rule.overlap, `${rule.coverage.toFixed(1)}%`
    ]));
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
    summarySheet["!cols"] = [{ wch: 31 }, { wch: 45 }, { wch: 55 }, { wch: 17 }, { wch: 17 }, { wch: 20 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

    const originalHeaders = state.tickets[0]?.headers || [];
    const outputHeaders = [
      ...originalHeaders,
      "Classification Count",
      "Classification Result",
      "Classified Alert Types",
      "Matched Keyword Pairs"
    ];
    const ticketRows = state.results.map((result) => [
      ...result.values,
      result.matches.length,
      result.resultLabel,
      result.matches.map((match) => match.type).join(" | "),
      result.matches.map((match) => `${match.subjectKeyword} + ${match.descriptionKeyword}`).join(" | ")
    ]);
    const classificationSheet = XLSX.utils.aoa_to_sheet([outputHeaders, ...ticketRows]);
    classificationSheet["!cols"] = outputHeaders.map((header, index) => {
      const width = Math.max(String(header).length + 3, ...ticketRows.slice(0, 100).map((row) => String(row[index] ?? "").length + 2));
      return { wch: Math.min(55, Math.max(13, width)) };
    });
    if (outputHeaders.length) classificationSheet["!autofilter"] = { ref: `A1:${XLSX.utils.encode_col(outputHeaders.length - 1)}${ticketRows.length + 1}` };
    XLSX.utils.book_append_sheet(workbook, classificationSheet, "Ticket Classifications");

    const performanceHeaders = ["Alert Type", "Subject Keyword", "Description Keyword", "Tickets Matched", "Exclusive Matches", "Overlapping Matches", "Coverage"];
    const performanceRows = rulePerformance.map((rule) => [rule.type, rule.subjectKeyword, rule.descriptionKeyword, rule.matched, rule.exclusive, rule.overlap, `${rule.coverage.toFixed(1)}%`]);
    const performanceSheet = XLSX.utils.aoa_to_sheet([performanceHeaders, ...performanceRows]);
    performanceSheet["!cols"] = [{ wch: 30 }, { wch: 42 }, { wch: 52 }, { wch: 17 }, { wch: 17 }, { wch: 20 }, { wch: 14 }];
    performanceSheet["!autofilter"] = { ref: `A1:G${performanceRows.length + 1}` };
    XLSX.utils.book_append_sheet(workbook, performanceSheet, "Rule Performance");

    const supplementalHeaders = [
      ...originalHeaders,
      "Classification Count",
      "Classified Alert Types",
      "Matched Keyword Pairs"
    ];
    const toSupplementalRow = (result) => [
      ...result.values,
      result.matches.length,
      result.matches.map((match) => match.type).join(" | "),
      result.matches.map((match) => `${match.subjectKeyword} + ${match.descriptionKeyword}`).join(" | ")
    ];
    const multipleRows = state.results.filter((result) => result.matches.length > 1).map(toSupplementalRow);
    const noMatchRows = state.results.filter((result) => result.matches.length === 0).map((result) => [
      ...result.values, 0, "No rule matched both the subject and description keywords."
    ]);
    const multipleSheet = XLSX.utils.aoa_to_sheet([supplementalHeaders, ...multipleRows]);
    const noMatchHeaders = [...originalHeaders, "Classification Count", "Reason"];
    const noMatchSheet = XLSX.utils.aoa_to_sheet([noMatchHeaders, ...noMatchRows]);
    XLSX.utils.book_append_sheet(workbook, multipleSheet, "Multiple Classifications");
    XLSX.utils.book_append_sheet(workbook, noMatchSheet, "No Match");
    return workbook;
  }

  function downloadRulesTemplate() {
    if (!window.XLSX) {
      showToast("Excel export could not load. Check your internet connection and refresh.");
      return;
    }
    const rows = [
      ["Type", "Subject Keyword", "Description Keyword"],
      ...DEFAULT_RULES.map((rule) => [rule.type, rule.subjectKeyword, rule.descriptionKeyword])
    ];
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!cols"] = [{ wch: 32 }, { wch: 44 }, { wch: 55 }];
    worksheet["!autofilter"] = { ref: `A1:C${rows.length}` };
    XLSX.utils.book_append_sheet(workbook, worksheet, "Keyword Rules");
    XLSX.writeFile(workbook, "Ticket_Audit_Keyword_Rules_Template.xlsx");
    showToast("Downloaded the 21-rule keyword template.");
  }

  function downloadReport() {
    if (!state.hasReport || !window.XLSX) return;
    const workbook = buildExportWorkbook();
    XLSX.writeFile(workbook, "Ticket_Audit_Classification_Report.xlsx");
    showToast("Classification report exported to Excel.");
  }

  function resetAudit() {
    state.rules = DEFAULT_RULES.map((rule) => ({ ...rule }));
    state.tickets = [];
    state.results = [];
    state.ruleFileName = "Built-in sample rules";
    state.ticketFileName = "";
    state.activeFilter = "all";
    state.search = "";
    state.page = 1;
    state.hasReport = false;
    elements.rulesFile.value = "";
    elements.ticketsFile.value = "";
    elements.resultSearch.value = "";
    elements.rulesStatus.textContent = `${DEFAULT_RULES.length} built-in rules loaded`;
    elements.rulesDot.classList.remove("error");
    elements.rulesDot.classList.add("ready");
    elements.ticketsStatus.textContent = "No ticket workbook selected";
    elements.ticketsDot.classList.remove("ready", "error");
    elements.reportSection.hidden = true;
    elements.runButton.disabled = true;
    showToast("Audit cleared. The 21 built-in keyword rules are ready.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  elements.rulesFile.addEventListener("change", (event) => handleRulesUpload(event.target.files?.[0]));
  elements.ticketsFile.addEventListener("change", (event) => handleTicketsUpload(event.target.files?.[0]));
  elements.runButton.addEventListener("click", () => {
    if (!state.tickets.length) return;
    if (!state.rules.length) {
      showToast("Load at least one valid keyword rule before running the audit.");
      return;
    }
    renderReport();
    showToast(`Audit completed for ${state.tickets.length.toLocaleString()} ticket(s).`);
  });
  $("#download-template").addEventListener("click", downloadRulesTemplate);
  $("#download-report").addEventListener("click", downloadReport);
  $("#new-audit").addEventListener("click", resetAudit);
  $("#prev-page").addEventListener("click", () => {
    state.page = Math.max(1, state.page - 1);
    renderTicketResults();
  });
  $("#next-page").addEventListener("click", () => {
    state.page += 1;
    renderTicketResults();
  });
  elements.resultSearch.addEventListener("input", (event) => {
    state.search = event.target.value;
    state.page = 1;
    renderTicketResults();
  });
  elements.resultFilters.forEach((button) => {
    button.addEventListener("click", () => {
      state.activeFilter = button.dataset.filter;
      state.page = 1;
      elements.resultFilters.forEach((filterButton) => filterButton.classList.toggle("active", filterButton === button));
      renderTicketResults();
    });
  });

  [$("#rules-drop"), $("#tickets-drop")].forEach((dropZone) => {
    dropZone.addEventListener("dragover", (event) => {
      event.preventDefault();
      dropZone.classList.add("drag-over");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
    dropZone.addEventListener("drop", (event) => {
      event.preventDefault();
      dropZone.classList.remove("drag-over");
      const file = event.dataTransfer?.files?.[0];
      if (!file) return;
      const input = dropZone.querySelector("input[type='file']");
      if (input) {
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  });

  function updateClock() {
    const now = new Date();
    const formatted = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      hourCycle: "h23"
    }).format(now).replace(",", "");
    $("#clock").textContent = formatted;
  }

  updateClock();
  window.setInterval(updateClock, 1000);
  updateRunButton();
})();
