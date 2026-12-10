(() => {
  "use strict";

  const DEFAULT_RULES = [
    { type: "CPU alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "CPU Utilization" },
    { type: "Memory alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Memory Utilization" },
    { type: "Disk alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Server Free Disk Space" },
    { type: "Partition Alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Partition Details" },
    { type: "Server Availability", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "Probable device failure" },
    { type: "Firewall Availability", subjectKeyword: "OPM Network Availability", descriptionKeyword: "Firewall Probable device failure" },
    { type: "Firewall Availability", subjectKeyword: "OPM Availability Network Devices", descriptionKeyword: "Category: Firewall" },
    { type: "Firewall Availability", subjectKeyword: "OPM Network Availability Devices", descriptionKeyword: "Category: Firewall" },
    { type: "SDWAN Availability", subjectKeyword: "OPM Network Infrastructure Devices", descriptionKeyword: "Category: SDWAN" },
    { type: "SDWAN Availability", subjectKeyword: "OPM Availability Network Devices", descriptionKeyword: "Category: SDWAN" },
    { type: "Interface Availability", subjectKeyword: "OPM Interface Network Devices", descriptionKeyword: "util threshold violated" },
    { type: "Service Down", subjectKeyword: "OPM Infra Alerts: Service Down", descriptionKeyword: "Windows NT Service" },
    { type: "License Activation", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "License Activation" },
    { type: "Server Restart", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "initiated the restart of computer" },
    { type: "Server Shutdown", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "Shutdown", excludeDescriptionKeyword: "initiated the restart of computer" },
    { type: "Site24x7 Alert", subjectKeyword: "[Site24x7]", descriptionKeyword: "Monitor statusDown" },
    { type: "Azure Delete Backup Data", subjectKeyword: "Delete Backup Data", descriptionKeyword: "Azure Monitor Alert" },
    { type: "Azure Backup Failure", subjectKeyword: "Backup Failure", descriptionKeyword: "Azure Monitor Alert" },
    { type: "Azure Replication Health", subjectKeyword: "Replication health changed to Critical", descriptionKeyword: "Azure Monitor Alert" },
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

  function normalizeForMatch(value) {
    return String(value ?? "")
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
      .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ")
      .toLocaleLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function containsKeyword(text, keyword) {
    const normalizedKeyword = normalizeForMatch(keyword);
    return Boolean(normalizedKeyword) && normalizeForMatch(text).includes(normalizedKeyword);
  }

  function getRuleGroups(rules) {
    const groups = new Map();
    rules.forEach((rule, ruleIndex) => {
      const key = normalizeText(rule.type);
      if (!groups.has(key)) groups.set(key, { key, type: rule.type, alternatives: [] });
      groups.get(key).alternatives.push({ ...rule, ruleIndex });
    });
    return [...groups.values()];
  }

  function getUniqueTypeNames(rules) {
    return [...new Set(rules.map((rule) => rule.type))];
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
      const excludeSubjectIndex = findHeaderIndex(headerMap, ["Exclude Subject Keyword", "Subject Exclusion", "Exclude Subject"]);
      const excludeDescriptionIndex = findHeaderIndex(headerMap, ["Exclude Description Keyword", "Description Exclusion", "Exclude Description"]);
      if (typeIndex >= 0 && ((subjectIndex >= 0 && descriptionIndex >= 0) || combinedIndex >= 0)) {
        headerInfo = { rowIndex, typeIndex, subjectIndex, descriptionIndex, combinedIndex, excludeSubjectIndex, excludeDescriptionIndex };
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

      const excludeSubjectKeyword = headerInfo.excludeSubjectIndex >= 0
        ? cellText(row[headerInfo.excludeSubjectIndex]) : "";
      const excludeDescriptionKeyword = headerInfo.excludeDescriptionIndex >= 0
        ? cellText(row[headerInfo.excludeDescriptionIndex]) : "";

      if (!type || !subjectKeyword || !descriptionKeyword) {
        invalidRows.push(index + 1);
        continue;
      }

      const uniqueKey = [
        normalizeText(type),
        normalizeForMatch(subjectKeyword),
        normalizeForMatch(descriptionKeyword),
        normalizeForMatch(excludeSubjectKeyword),
        normalizeForMatch(excludeDescriptionKeyword)
      ].join("||");
      if (seen.has(uniqueKey)) continue;
      seen.add(uniqueKey);
      parsedRules.push({
        type, subjectKeyword, descriptionKeyword,
        excludeSubjectKeyword, excludeDescriptionKeyword
      });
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
      const typeCount = getRuleGroups(parsed.rules).length;
      elements.rulesStatus.textContent = `${typeCount} alert type(s) · ${parsed.rules.length} keyword pair(s) loaded from ${file.name}${parsed.invalidRows.length ? ` · ${parsed.invalidRows.length} invalid row(s) skipped` : ""}`;
      elements.rulesDot.classList.add("ready");
      updateRunButton();
      if (state.hasReport) showToast("Rules updated. Run the audit again to refresh the report.");
      else showToast(`${typeCount} alert types and ${parsed.rules.length} keyword pairs loaded.`);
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
      const normalizedSubject = normalizeForMatch(ticket.subject);
      const normalizedDescription = normalizeForMatch(ticket.description);
      const matchedRuleIndexes = [];
      const subjectMatchedRuleIndexes = [];
      const descriptionMatchedRuleIndexes = [];
      const excludedRuleIndexes = [];
      const subjectOnlyPairs = [];
      const descriptionOnlyPairs = [];
      const matchedPairs = [];

      rules.forEach((rule, ruleIndex) => {
        const subjectKeyword = normalizeForMatch(rule.subjectKeyword);
        const descriptionKeyword = normalizeForMatch(rule.descriptionKeyword);
        const subjectMatches = Boolean(subjectKeyword) && normalizedSubject.includes(subjectKeyword);
        const descriptionMatches = Boolean(descriptionKeyword) && normalizedDescription.includes(descriptionKeyword);
        const excludedBySubject = Boolean(normalizeForMatch(rule.excludeSubjectKeyword))
          && normalizedSubject.includes(normalizeForMatch(rule.excludeSubjectKeyword));
        const excludedByDescription = Boolean(normalizeForMatch(rule.excludeDescriptionKeyword))
          && normalizedDescription.includes(normalizeForMatch(rule.excludeDescriptionKeyword));

        if (subjectMatches) subjectMatchedRuleIndexes.push(ruleIndex);
        if (descriptionMatches) descriptionMatchedRuleIndexes.push(ruleIndex);

        if (subjectMatches && descriptionMatches && (excludedBySubject || excludedByDescription)) {
          excludedRuleIndexes.push(ruleIndex);
          return;
        }
        if (subjectMatches && descriptionMatches) {
          matchedRuleIndexes.push(ruleIndex);
          matchedPairs.push({ ...rule, ruleIndex });
        } else if (subjectMatches) {
          subjectOnlyPairs.push({ ...rule, ruleIndex });
        } else if (descriptionMatches) {
          descriptionOnlyPairs.push({ ...rule, ruleIndex });
        }
      });

      const matchesByType = new Map();
      matchedPairs.forEach((pair) => {
        const typeKey = normalizeText(pair.type);
        if (!matchesByType.has(typeKey)) {
          matchesByType.set(typeKey, { type: pair.type, typeKey, matchedPairs: [] });
        }
        matchesByType.get(typeKey).matchedPairs.push(pair);
      });
      const matches = [...matchesByType.values()];

      const uniqueTypes = (pairs) => [...new Set(pairs.map((pair) => pair.type))];
      const fieldDiagnostics = {
        subjectOnlyTypes: uniqueTypes(subjectOnlyPairs),
        descriptionOnlyTypes: uniqueTypes(descriptionOnlyPairs),
        excludedTypes: uniqueTypes(excludedRuleIndexes.map((ruleIndex) => rules[ruleIndex])),
        message: ""
      };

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

      if (matches.length) {
        fieldDiagnostics.message = `${matchedPairs.length} keyword pair(s) matched across ${matches.length} unique alert type(s).`;
      } else if (excludedRuleIndexes.length) {
        fieldDiagnostics.message = "Both keywords matched, but an exclusion keyword prevented classification.";
      } else if (subjectOnlyPairs.length && descriptionOnlyPairs.length) {
        fieldDiagnostics.message = "Subject and description keywords were found, but not together in the same rule pair.";
      } else if (subjectOnlyPairs.length) {
        fieldDiagnostics.message = "Subject keyword found; its paired description keyword was not found.";
      } else if (descriptionOnlyPairs.length) {
        fieldDiagnostics.message = "Description keyword found; its paired subject keyword was not found.";
      } else {
        fieldDiagnostics.message = "No configured subject or description keywords were found.";
      }

      return {
        ...ticket,
        matches,
        matchedPairs,
        matchedRuleIndexes,
        subjectMatchedRuleIndexes,
        descriptionMatchedRuleIndexes,
        excludedRuleIndexes,
        subjectOnlyPairs,
        descriptionOnlyPairs,
        fieldDiagnostics,
        resultKey,
        resultLabel
      };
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
    return getRuleGroups(rules).map((group) => {
      const hits = results.filter((result) => result.matches.some((match) => match.typeKey === group.key));
      const overlap = hits.filter((result) => result.matches.length > 1).length;
      const alternatives = group.alternatives.map((rule) => {
        const ruleIndex = rule.ruleIndex;
        const subjectHits = results.filter((result) => result.subjectMatchedRuleIndexes.includes(ruleIndex)).length;
        const descriptionHits = results.filter((result) => result.descriptionMatchedRuleIndexes.includes(ruleIndex)).length;
        const matched = results.filter((result) => result.matchedRuleIndexes.includes(ruleIndex)).length;
        const excluded = results.filter((result) => result.excludedRuleIndexes.includes(ruleIndex)).length;
        return { ...rule, subjectHits, descriptionHits, matched, excluded };
      });
      return {
        type: group.type,
        key: group.key,
        matched: hits.length,
        exclusive: hits.length - overlap,
        overlap,
        coverage: results.length ? (hits.length / results.length) * 100 : 0,
        alternatives,
        pairsUsed: alternatives.filter((pair) => pair.matched > 0).length
      };
    });
  }

  function setText(selector, value) {
    $(selector).textContent = String(value);
  }

  function renderSummary() {
    const metrics = getMetrics(state.results);
    const typeCount = getRuleGroups(state.rules).length;
    setText("#metric-total", metrics.total.toLocaleString());
    setText("#metric-single", metrics.single.toLocaleString());
    setText("#metric-double", metrics.double.toLocaleString());
    setText("#metric-multiple", metrics.multiple.toLocaleString());
    setText("#metric-unmatched", metrics.unmatched.toLocaleString());
    setText("#rule-count", `${typeCount} types · ${state.rules.length} pairs`);
    setText("#ticket-count", `${metrics.total.toLocaleString()} tickets`);
    setText("#report-meta", `${state.ticketFileName} · ${typeCount} alert types / ${state.rules.length} keyword pairs · ${new Date().toLocaleString()}`);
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
    performance.forEach((group) => {
      const row = document.createElement("tr");
      createCell(row, group.type);

      const pairsCell = document.createElement("td");
      const pairList = document.createElement("div");
      pairList.className = "rule-pair-list";
      group.alternatives.forEach((pair, index) => {
        const item = document.createElement("div");
        item.className = "rule-pair-line";
        const phrase = document.createElement("strong");
        phrase.textContent = `S: “${pair.subjectKeyword}” + D: “${pair.descriptionKeyword}”`;
        const counts = document.createElement("small");
        counts.textContent = `Subject hits ${pair.subjectHits.toLocaleString()} · Description hits ${pair.descriptionHits.toLocaleString()} · Both ${pair.matched.toLocaleString()}${pair.excluded ? ` · Excluded ${pair.excluded}` : ""}`;
        item.append(phrase, counts);
        if (pair.excludeSubjectKeyword || pair.excludeDescriptionKeyword) {
          const exclude = document.createElement("small");
          exclude.className = "rule-exclusion";
          exclude.textContent = `Exclude: ${[pair.excludeSubjectKeyword, pair.excludeDescriptionKeyword].filter(Boolean).join(" / ")}`;
          item.appendChild(exclude);
        }
        pairList.appendChild(item);
      });
      pairsCell.appendChild(pairList);
      row.appendChild(pairsCell);
      createCell(row, group.matched.toLocaleString(), "numeric");
      createCell(row, `${group.pairsUsed}/${group.alternatives.length}`, "numeric");
      createCell(row, group.overlap.toLocaleString(), "numeric");

      const coverageCell = document.createElement("td");
      coverageCell.className = "numeric";
      const track = document.createElement("span");
      track.className = "coverage-track";
      const fill = document.createElement("span");
      fill.className = "coverage-fill";
      fill.style.width = `${Math.min(100, group.coverage)}%`;
      track.appendChild(fill);
      const percentage = document.createElement("span");
      percentage.textContent = `${group.coverage.toFixed(1)}%`;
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
      const diagnosticTerms = [
        result.fieldDiagnostics.message,
        ...result.fieldDiagnostics.subjectOnlyTypes,
        ...result.fieldDiagnostics.descriptionOnlyTypes,
        ...result.fieldDiagnostics.excludedTypes
      ];
      const pairTerms = result.matchedPairs.flatMap((pair) => [
        pair.type, pair.subjectKeyword, pair.descriptionKeyword,
        pair.excludeSubjectKeyword, pair.excludeDescriptionKeyword
      ]);
      const haystack = normalizeText([
        result.requestId, result.subject, result.description, result.technician,
        result.resultLabel, ...pairTerms, ...diagnosticTerms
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
          item.appendChild(name);
          match.matchedPairs.forEach((pair) => {
            const terms = document.createElement("small");
            terms.textContent = `Subject: “${pair.subjectKeyword}” + Description: “${pair.descriptionKeyword}”`;
            item.appendChild(terms);
          });
          matchList.appendChild(item);
        });
        matchCell.appendChild(matchList);
      } else {
        const noMatch = document.createElement("span");
        noMatch.className = "no-match-text";
        noMatch.textContent = "No complete subject + description pair matched.";
        matchCell.appendChild(noMatch);
      }
      row.appendChild(matchCell);

      const diagnosticCell = document.createElement("td");
      diagnosticCell.className = "diagnostic-cell";
      const diagnosticMessage = document.createElement("span");
      diagnosticMessage.textContent = result.fieldDiagnostics.message;
      diagnosticCell.appendChild(diagnosticMessage);
      if (result.fieldDiagnostics.subjectOnlyTypes.length) {
        const subjectOnly = document.createElement("small");
        subjectOnly.textContent = `Subject-only candidates: ${result.fieldDiagnostics.subjectOnlyTypes.join(", ")}`;
        diagnosticCell.appendChild(subjectOnly);
      }
      if (result.fieldDiagnostics.descriptionOnlyTypes.length) {
        const descriptionOnly = document.createElement("small");
        descriptionOnly.textContent = `Description-only candidates: ${result.fieldDiagnostics.descriptionOnlyTypes.join(", ")}`;
        diagnosticCell.appendChild(descriptionOnly);
      }
      if (result.fieldDiagnostics.excludedTypes.length) {
        const excluded = document.createElement("small");
        excluded.textContent = `Excluded by rule condition: ${result.fieldDiagnostics.excludedTypes.join(", ")}`;
        diagnosticCell.appendChild(excluded);
      }
      row.appendChild(diagnosticCell);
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
      ["Rule logic", "Each alternative pair requires Subject keyword AND Description keyword. Repeated alert types are OR alternatives and count once per ticket."],
      ["Text matching", "Case-insensitive Unicode normalization; invisible characters and punctuation are normalized before phrase matching."],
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
      ["Alert type", "Alternative pairs", "Matched tickets", "Pairs used", "Overlapping tickets", "Coverage"]
    ];
    rulePerformance.forEach((group) => summaryRows.push([
      group.type,
      group.alternatives.map((pair) => `Subject: ${pair.subjectKeyword} + Description: ${pair.descriptionKeyword}`).join(" OR "),
      group.matched, `${group.pairsUsed}/${group.alternatives.length}`,
      group.overlap, `${group.coverage.toFixed(1)}%`
    ]));
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
    summarySheet["!cols"] = [{ wch: 31 }, { wch: 76 }, { wch: 17 }, { wch: 14 }, { wch: 20 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

    const originalHeaders = state.tickets[0]?.headers || [];
    const diagnosticColumns = [
      "Classification Count", "Classification Result", "Classified Alert Types",
      "Matched Keyword Pairs", "Subject-only Alert Type Candidates",
      "Description-only Alert Type Candidates", "Field Diagnostic"
    ];
    const outputHeaders = [...originalHeaders, ...diagnosticColumns];
    const matchedPairText = (result) => result.matchedPairs.map((pair) =>
      `${pair.type}: ${pair.subjectKeyword} + ${pair.descriptionKeyword}`
    ).join(" | ");
    const toDetailRow = (result) => [
      ...result.values,
      result.matches.length,
      result.resultLabel,
      result.matches.map((match) => match.type).join(" | "),
      matchedPairText(result),
      result.fieldDiagnostics.subjectOnlyTypes.join(" | "),
      result.fieldDiagnostics.descriptionOnlyTypes.join(" | "),
      result.fieldDiagnostics.message
    ];
    const ticketRows = state.results.map(toDetailRow);
    const classificationSheet = XLSX.utils.aoa_to_sheet([outputHeaders, ...ticketRows]);
    classificationSheet["!cols"] = outputHeaders.map((header, index) => {
      const width = Math.max(String(header).length + 3, ...ticketRows.slice(0, 100).map((row) => String(row[index] ?? "").length + 2));
      return { wch: Math.min(60, Math.max(13, width)) };
    });
    if (outputHeaders.length) classificationSheet["!autofilter"] = { ref: `A1:${XLSX.utils.encode_col(outputHeaders.length - 1)}${ticketRows.length + 1}` };
    XLSX.utils.book_append_sheet(workbook, classificationSheet, "Ticket Classifications");

    const pairHeaders = [
      "Alert Type", "Subject Keyword", "Description Keyword",
      "Exclude Subject Keyword", "Exclude Description Keyword",
      "Subject-field hits", "Description-field hits", "Both fields matched",
      "Excluded after both matched"
    ];
    const pairRows = rulePerformance.flatMap((group) => group.alternatives.map((pair) => [
      group.type, pair.subjectKeyword, pair.descriptionKeyword,
      pair.excludeSubjectKeyword || "", pair.excludeDescriptionKeyword || "",
      pair.subjectHits, pair.descriptionHits, pair.matched, pair.excluded
    ]));
    const pairSheet = XLSX.utils.aoa_to_sheet([pairHeaders, ...pairRows]);
    pairSheet["!cols"] = [{ wch: 30 }, { wch: 42 }, { wch: 48 }, { wch: 32 }, { wch: 40 }, { wch: 17 }, { wch: 20 }, { wch: 18 }, { wch: 22 }];
    pairSheet["!autofilter"] = { ref: `A1:I${pairRows.length + 1}` };
    XLSX.utils.book_append_sheet(workbook, pairSheet, "Rule Pair Diagnostics");

    const performanceHeaders = ["Alert Type", "Alternative Pairs", "Tickets Matched", "Pairs Used", "Exclusive Matches", "Overlapping Matches", "Coverage"];
    const performanceRows = rulePerformance.map((group) => [
      group.type, group.alternatives.length, group.matched, `${group.pairsUsed}/${group.alternatives.length}`,
      group.exclusive, group.overlap, `${group.coverage.toFixed(1)}%`
    ]);
    const performanceSheet = XLSX.utils.aoa_to_sheet([performanceHeaders, ...performanceRows]);
    performanceSheet["!cols"] = [{ wch: 30 }, { wch: 17 }, { wch: 17 }, { wch: 14 }, { wch: 17 }, { wch: 20 }, { wch: 14 }];
    performanceSheet["!autofilter"] = { ref: `A1:G${performanceRows.length + 1}` };
    XLSX.utils.book_append_sheet(workbook, performanceSheet, "Rule Performance");

    const multipleRows = state.results.filter((result) => result.matches.length > 1).map(toDetailRow);
    const noMatchRows = state.results.filter((result) => result.matches.length === 0).map(toDetailRow);
    const multipleSheet = XLSX.utils.aoa_to_sheet([outputHeaders, ...multipleRows]);
    const noMatchSheet = XLSX.utils.aoa_to_sheet([outputHeaders, ...noMatchRows]);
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
      ["Type", "Subject Keyword", "Description Keyword", "Exclude Subject Keyword", "Exclude Description Keyword"],
      ...DEFAULT_RULES.map((rule) => [
        rule.type, rule.subjectKeyword, rule.descriptionKeyword,
        rule.excludeSubjectKeyword || "", rule.excludeDescriptionKeyword || ""
      ])
    ];
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!cols"] = [{ wch: 32 }, { wch: 44 }, { wch: 55 }, { wch: 36 }, { wch: 42 }];
    worksheet["!autofilter"] = { ref: `A1:E${rows.length}` };
    XLSX.utils.book_append_sheet(workbook, worksheet, "Keyword Rules");
    XLSX.writeFile(workbook, "Ticket_Audit_Keyword_Rules_Template.xlsx");
    showToast(`Downloaded ${getRuleGroups(DEFAULT_RULES).length} alert types across ${DEFAULT_RULES.length} alternative keyword pairs.`);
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
    elements.rulesStatus.textContent = `${getRuleGroups(DEFAULT_RULES).length} built-in alert types · ${DEFAULT_RULES.length} keyword pairs loaded`;
    elements.rulesDot.classList.remove("error");
    elements.rulesDot.classList.add("ready");
    elements.ticketsStatus.textContent = "No ticket workbook selected";
    elements.ticketsDot.classList.remove("ready", "error");
    elements.reportSection.hidden = true;
    elements.runButton.disabled = true;
    showToast(`Audit cleared. ${getRuleGroups(DEFAULT_RULES).length} built-in alert types and ${DEFAULT_RULES.length} keyword pairs are ready.`);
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
