(() => {
  "use strict";

  const DEFAULT_RULES = [
    { type: "CPU alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "CPU Utilization" },
    { type: "CPU alert", subjectKeyword: "OPM Firewall Devices", descriptionKeyword: "CPU Utilization" },
    { type: "Memory alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Memory Utilization" },
    { type: "Memory alert", subjectKeyword: "OPM Firewall Devices", descriptionKeyword: "Memory Utilization" },
    { type: "Memory alert", subjectKeyword: "OPM Network Firewall Devices", descriptionKeyword: "Memory Utilization" },
    { type: "Disk alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Server Free Disk Space" },
    { type: "Disk alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Free Disk Space in GB" },
    { type: "Partition Alert", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "Partition Details" },
    { type: "Server Availability", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "Probable device failure" },
    { type: "Firewall Availability", subjectKeyword: "OPM Network Availability", descriptionKeyword: "Firewall Probable device failure" },
    { type: "Firewall Availability", subjectKeyword: "OPM Availability Network Devices", descriptionKeyword: "Category: Firewall" },
    { type: "Firewall Availability", subjectKeyword: "OPM Network Availability Devices", descriptionKeyword: "Category: Firewall" },
    { type: "Firewall Availability", subjectKeyword: "OPM Firewall Devices", descriptionKeyword: "Fortinet VPN Tunnel Status" },
    { type: "Firewall Availability", subjectKeyword: "OPM Network Firewall Devices", descriptionKeyword: "Fortinet VPN Tunnel Status" },
    { type: "Firewall Availability", subjectKeyword: "OPM Availability Network Devices", descriptionKeyword: "Category: Firew" },
    { type: "Firewall Availability", subjectKeyword: "OPM Network Availability Devices", descriptionKeyword: "Category: Firew" },
    { type: "SDWAN Availability", subjectKeyword: "OPM Network Infrastructure Devices", descriptionKeyword: "Category: SDWAN" },
    { type: "SDWAN Availability", subjectKeyword: "OPM Availability Network Devices", descriptionKeyword: "Category: SDWAN" },
    { type: "SDWAN Availability", subjectKeyword: "OPM Network Availability Devices", descriptionKeyword: "Category: SDWAN" },
    { type: "SDWAN Availability", subjectKeyword: "Silver EdgeConnect", descriptionKeyword: "Probable device failure" },
    { type: "SDWAN Availability", subjectKeyword: "Silver Peak", descriptionKeyword: "Probable device failure" },
    { type: "Interface Availability", subjectKeyword: "OPM Interface Network Devices", descriptionKeyword: "util threshold violated" },
    { type: "Interface Availability", subjectKeyword: "OPM Network Interface Devices", descriptionKeyword: "util threshold violated" },
    { type: "Service Down", subjectKeyword: "OPM Infra Alerts: Service Down", descriptionKeyword: "Windows NT Service" },
    { type: "Service Down", subjectKeyword: "OPM Infra Alerts: Service Down", descriptionKeyword: "Service is Down" },
    { type: "License Activation", subjectKeyword: "OPM Infra Alerts", descriptionKeyword: "License Activation" },
    { type: "Server Restart", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "initiated the restart of computer" },
    { type: "Server Restart", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "initiated the Reinicio of computer" },
    { type: "Server Shutdown", subjectKeyword: "OPM Availability Alerts", descriptionKeyword: "Shutdown", excludeDescriptionKeyword: "initiated the restart of computer" },
    { type: "Site24x7 Alert", subjectKeyword: "[Site24x7]", descriptionKeyword: "Monitor status" },
    { type: "Site24x7 Alert", subjectKeyword: "[Site24x7]", descriptionKeyword: "Azure Resource monitor" },
    { type: "Site24x7 Alert", subjectKeyword: "[Site24x7]", descriptionKeyword: "Status Change Attributes" },
    { type: "Azure Delete Backup Data", subjectKeyword: "Delete Backup Data", descriptionKeyword: "Azure Monitor Alert" },
    { type: "Azure Backup Failure", subjectKeyword: "Backup Failure", descriptionKeyword: "Azure Monitor Alert" },
    { type: "Azure Backup Failure", subjectKeyword: "Backup Failure", descriptionKeyword: "degraded email experience" },
    { type: "Azure Backup Tiering Failure", subjectKeyword: "Tiering Failure", descriptionKeyword: "Azure Monitor Alert" },
    { type: "Azure Replication Health", subjectKeyword: "Replication health changed to Critical", descriptionKeyword: "Azure Monitor Alert" },
    { type: "DIP Failure", subjectKeyword: "[PROD] Integration failure alert", descriptionKeyword: "Failed executions" },
    { type: "DIP Failure", subjectKeyword: "[PROD] Integration failure alert", descriptionKeyword: "integration failure threshold has been crossed" },
    { type: "DIP Gone Silent – Proxy", subjectKeyword: "[PROD] ALERT: proxy", descriptionKeyword: "has not returned a response" },
    { type: "DIP Gone Silent", subjectKeyword: "[PROD] ALERT", descriptionKeyword: "has gone silent" },
    { type: "Azure Backup Non-Compliance", subjectKeyword: "Azure backup non-compliance", descriptionKeyword: "not compliant with the backup requirement" },
    { type: "Azure VM Without NSG", subjectKeyword: "Azure VM Without NSG", descriptionKeyword: "Network Security Group (NSG)" },
    { type: "Telephony Availability", subjectKeyword: "OPM Availability Telephony Alerts", descriptionKeyword: "Probable device failure" },
    { type: "AP Availability", subjectKeyword: "OPM Availability Network Devices", descriptionKeyword: "Category: AP" },
    { type: "AP Availability", subjectKeyword: "OPM Network Availability Devices", descriptionKeyword: "Category: AP" },
    { type: "Switch Availability", subjectKeyword: "OPM Availability Network Devices", descriptionKeyword: "Category: Switch" }
  ];

  // Site24x7 metadata enrichment is separate from alert-type keyword pairs.
  const SITE24X7_COUNTRY_CAPTURE_RULE = {
    alertType: "Site24x7 Alert",
    titleLabel: "Display Name",
    countryNames: [
      "Barbados", "Belgium", "Bolivia", "Bulgaria", "Chile", "Colombia",
      "Costa Rica", "Ecuador", "Estonia", "Finland", "Greece", "Guatemala",
      "Indonesia", "Latvia", "Lithuania", "Mexico", "Panama", "Peru",
      "Philippines", "Poland", "Romania", "Singapore", "Uruguay"
    ]
  };

  const PAGE_SIZE = 50;
  const state = {
    rules: DEFAULT_RULES.map((rule) => ({ ...rule })),
    tickets: [],
    results: [],
    ruleFileName: "Built-in sample rules",
    ticketFileName: "",
    activeFilter: "all",
    search: "",
    selectedAlertTypes: new Set(),
    page: 1,
    hasReport: false
  };

  const $ = (selector) => document.querySelector(selector);
  const elements = {
    ticketsFile: $("#tickets-file"),
    ticketsStatus: $("#tickets-status"),
    ticketsDot: $("#tickets-dot"),
    uploadModal: $("#upload-modal"),
    closeUpload: $("#close-upload"),
    runButton: $("#run-audit"),
    reportSection: $("#report-section"),
    resultSearch: $("#result-search"),
    resultFilters: [...document.querySelectorAll(".filter-tab")],
    alertTypeFilterButton: $("#alert-type-filter-button"),
    alertTypeFilterPanel: $("#alert-type-filter-panel"),
    alertTypeFilterOptions: $("#alert-type-filter-options"),
    alertTypeFilterCount: $("#alert-type-filter-count"),
    clearAlertTypeFilter: $("#clear-alert-type-filter"),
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

  function extractSite24x7Title(description) {
    const text = String(description ?? "");
    const labelIndex = text.toLowerCase().indexOf("display name");
    if (labelIndex < 0) return "";

    const titleStart = labelIndex + "display name".length;
    const remaining = text.slice(titleStart);
    const lowered = remaining.toLowerCase();
    const terminators = [
      "ping monitor",
      "azure resource monitor",
      "azure monitor",
      "monitor status",
      "status change attributes"
    ];
    let titleEnd = remaining.length;
    terminators.forEach((marker) => {
      const index = lowered.indexOf(marker);
      if (index >= 0 && index < titleEnd) titleEnd = index;
    });

    return remaining.slice(0, titleEnd)
      .replaceAll("\r", " ")
      .replaceAll("\n", " ")
      .split(" ")
      .filter(Boolean)
      .join(" ")
      .trim();
  }

  function extractSite24x7Country(value) {
    const normalized = " " + normalizeForMatch(value) + " ";
    if (!normalized.trim()) return "";
    return SITE24X7_COUNTRY_CAPTURE_RULE.countryNames.find((country) => {
      const keyword = normalizeForMatch(country);
      return keyword && normalized.includes(" " + keyword + " ");
    }) || "";
  }

  function getSite24x7CountryMetadata(ticket, matches) {
    const site24x7TypeKey = normalizeText(SITE24X7_COUNTRY_CAPTURE_RULE.alertType);
    const subjectText = String(ticket.subject ?? "").trim().toLowerCase();
    const isSite24x7 = subjectText.startsWith("[site24x7]")
      || matches.some((match) => match.typeKey === site24x7TypeKey);
    if (!isSite24x7) {
      return {
        isSite24x7: false,
        site24x7Title: "",
        subjectCountry: "",
        titleCountry: "",
        country: "",
        countryMatchStatus: ""
      };
    }

    const site24x7Title = extractSite24x7Title(ticket.description);
    const subjectCountry = extractSite24x7Country(ticket.subject);
    const titleCountry = extractSite24x7Country(site24x7Title);
    let country = "";
    let countryMatchStatus = "Not found";

    if (subjectCountry && titleCountry) {
      if (normalizeForMatch(subjectCountry) === normalizeForMatch(titleCountry)) {
        country = subjectCountry;
        countryMatchStatus = "Both match";
      } else {
        countryMatchStatus = "Mismatch";
      }
    } else if (subjectCountry) {
      country = subjectCountry;
      countryMatchStatus = "Subject only";
    } else if (titleCountry) {
      country = titleCountry;
      countryMatchStatus = "Title only";
    }

    return {
      isSite24x7: true,
      site24x7Title,
      subjectCountry,
      titleCountry,
      country,
      countryMatchStatus
    };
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

  function getSafeTicketUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const parsed = new URL(value.trim());
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function getRequestIdHyperlink(cell) {
    const target = cell?.l?.Target || cell?.l?.target || "";
    const cellUrl = getSafeTicketUrl(target);
    if (cellUrl) return cellUrl;

    // Also support Excel formulas such as =HYPERLINK("https://…", "Request ID").
    const formula = String(cell?.f || "");
    const formulaStart = formula.toUpperCase().indexOf("HYPERLINK(");
    if (formulaStart >= 0) {
      const firstQuote = formula.indexOf('"', formulaStart);
      const secondQuote = firstQuote >= 0 ? formula.indexOf('"', firstQuote + 1) : -1;
      if (firstQuote >= 0 && secondQuote > firstQuote) {
        const formulaUrl = formula.slice(firstQuote + 1, secondQuote).replace(/""/g, '"');
        return getSafeTicketUrl(formulaUrl);
      }
    }
    return "";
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
      const requestId = cellText(row[requestIndex]);
      const requestIdCellAddress = XLSX.utils.encode_cell({ r: index, c: requestIndex });
      const requestIdCell = workbook.Sheets[sheetName]?.[requestIdCellAddress];
      const requestIdUrl = getRequestIdHyperlink(requestIdCell);
      const subject = cellText(row[subjectIndex]);
      const description = cellText(row[descriptionIndex]);
      if (!subject && !description && !requestId) continue;
      tickets.push({
        excelRow: index + 1,
        requestId: requestId || `Row ${index + 1}`,
        requestIdUrl,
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
      const site24x7Metadata = getSite24x7CountryMetadata(ticket, matches);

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
        ...site24x7Metadata,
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

  function updateAlertTypeFilterButton() {
    const count = state.selectedAlertTypes.size;
    elements.alertTypeFilterCount.textContent = count ? String(count) : "";
    elements.alertTypeFilterCount.hidden = count === 0;
    elements.alertTypeFilterButton.classList.toggle("is-active", count > 0);
    elements.alertTypeFilterButton.setAttribute("aria-pressed", String(count > 0));
    elements.alertTypeFilterButton.setAttribute(
      "aria-label",
      count ? `Filter by alert type, ${count} selected` : "Filter by alert type"
    );
    elements.alertTypeFilterButton.title = count
      ? `${count} alert type filter(s) active`
      : "Filter by matched alert type";
  }

  function renderAlertTypeFilterOptions() {
    const groups = getRuleGroups(state.rules);
    elements.alertTypeFilterOptions.replaceChildren();

    groups.forEach((group) => {
      const matchedCount = state.results.filter((result) =>
        result.matches.some((match) => match.typeKey === group.key)
      ).length;

      const label = document.createElement("label");
      label.className = "alert-type-option";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = group.key;
      checkbox.dataset.alertType = group.key;
      checkbox.checked = state.selectedAlertTypes.has(group.key);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) state.selectedAlertTypes.add(group.key);
        else state.selectedAlertTypes.delete(group.key);

        state.page = 1;
        updateAlertTypeFilterButton();
        renderTicketResults();
      });

      const name = document.createElement("span");
      name.className = "alert-type-option-name";
      name.textContent = group.type;

      const count = document.createElement("span");
      count.className = "alert-type-option-count";
      count.textContent = matchedCount.toLocaleString();

      label.append(checkbox, name, count);
      elements.alertTypeFilterOptions.appendChild(label);
    });

    updateAlertTypeFilterButton();
  }

  function setAlertTypeFilterOpen(open) {
    elements.alertTypeFilterPanel.hidden = !open;
    elements.alertTypeFilterButton.setAttribute("aria-expanded", String(open));
    if (open) {
      const firstCheckbox = elements.alertTypeFilterOptions.querySelector("input");
      if (firstCheckbox) firstCheckbox.focus({ preventScroll: true });
    }
  }

  function getFilteredResults() {
    const query = normalizeText(state.search);
    return state.results.filter((result) => {
      const filterMatches = state.activeFilter === "all" || result.resultKey === state.activeFilter;
      if (!filterMatches) return false;

      const alertTypeMatches = state.selectedAlertTypes.size === 0
        || result.matches.some((match) => state.selectedAlertTypes.has(match.typeKey));
      if (!alertTypeMatches) return false;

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
        result.requestId, result.subject, result.description,
        result.site24x7Title, result.subjectCountry, result.titleCountry, result.country,
        result.countryMatchStatus, result.resultLabel, ...pairTerms, ...diagnosticTerms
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

  function showDiagnosticTooltip(button) {
    const tooltip = $("#diagnostic-tooltip");
    if (!tooltip) return;
    tooltip.textContent = button.dataset.diagnostics || "No field diagnostics available.";
    tooltip.hidden = false;
    button.setAttribute("aria-expanded", "true");
    button.setAttribute("aria-describedby", "diagnostic-tooltip");

    const rect = button.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    const gutter = 12;
    const left = Math.min(
      Math.max(gutter, rect.right - tooltipRect.width),
      Math.max(gutter, window.innerWidth - tooltipRect.width - gutter)
    );
    let top = rect.bottom + 8;
    if (top + tooltipRect.height > window.innerHeight - gutter) {
      top = rect.top - tooltipRect.height - 8;
    }
    top = Math.max(gutter, Math.min(top, window.innerHeight - tooltipRect.height - gutter));
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function hideDiagnosticTooltip(button) {
    const tooltip = $("#diagnostic-tooltip");
    if (tooltip) tooltip.hidden = true;
    if (button) {
      button.setAttribute("aria-expanded", "false");
      button.removeAttribute("aria-describedby");
      button.dataset.pinned = "false";
    }
  }

  async function copyRequestId(requestId, button) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(requestId));
      } else {
        const temporaryInput = document.createElement("textarea");
        temporaryInput.value = String(requestId);
        temporaryInput.setAttribute("readonly", "");
        temporaryInput.style.position = "fixed";
        temporaryInput.style.opacity = "0";
        temporaryInput.style.pointerEvents = "none";
        document.body.appendChild(temporaryInput);
        temporaryInput.select();
        const copied = document.execCommand("copy");
        temporaryInput.remove();
        if (!copied) throw new Error("Clipboard copy was not allowed by this browser.");
      }
      button.classList.add("copied");
      button.title = "Copied!";
      showToast(`Copied Request ID ${requestId}`);
      window.setTimeout(() => {
        button.classList.remove("copied");
        button.title = "Copy Request ID";
      }, 1400);
    } catch (error) {
      showToast("Could not copy this Request ID. Please copy it manually.", 4200);
    }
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
      const requestIdCell = document.createElement("td");
      requestIdCell.className = "request-id-cell";
      const requestIdContent = document.createElement("div");
      requestIdContent.className = "request-id-content";

      if (result.requestIdUrl) {
        const requestIdLink = document.createElement("a");
        requestIdLink.className = "request-id-link";
        requestIdLink.href = result.requestIdUrl;
        requestIdLink.target = "_blank";
        requestIdLink.rel = "noopener noreferrer";
        requestIdLink.textContent = result.requestId;
        requestIdLink.title = "Open ticket in a new tab";
        requestIdContent.appendChild(requestIdLink);
      } else {
        const requestIdText = document.createElement("span");
        requestIdText.className = "request-id-text";
        requestIdText.textContent = result.requestId;
        requestIdContent.appendChild(requestIdText);
      }

      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "request-id-copy";
      copyButton.textContent = "⧉";
      copyButton.title = "Copy Request ID";
      copyButton.setAttribute("aria-label", `Copy Request ID ${result.requestId}`);
      copyButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        copyRequestId(result.requestId, copyButton);
      });
      requestIdContent.appendChild(copyButton);
      requestIdCell.appendChild(requestIdContent);
      row.appendChild(requestIdCell);

      const subjectCell = createCell(row, result.subject || "(No subject)");
      subjectCell.title = result.subject || "No subject";
      const descriptionCell = createCell(row, result.description || "(No description)", "description-cell");
      descriptionCell.title = result.description || "No description";

      const countryCell = document.createElement("td");
      countryCell.className = "country-cell";
      if (result.isSite24x7) {
        const countryContent = document.createElement("div");
        countryContent.className = "country-cell-content";

        const countryName = document.createElement("strong");
        countryName.textContent = result.country || "Not identified";
        countryContent.appendChild(countryName);

        const sourceValues = document.createElement("small");
        sourceValues.textContent = "Subject: " + (result.subjectCountry || "—")
          + " · Title: " + (result.titleCountry || "—");
        countryContent.appendChild(sourceValues);

        const consistency = document.createElement("small");
        consistency.className = result.countryMatchStatus === "Both match"
          ? "country-match-ok" : "country-match-review";
        consistency.textContent = result.countryMatchStatus;
        countryContent.appendChild(consistency);

        countryCell.appendChild(countryContent);
      } else {
        countryCell.textContent = "—";
      }
      row.appendChild(countryCell);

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
      const diagnosticLines = [result.fieldDiagnostics.message];
      if (result.fieldDiagnostics.subjectOnlyTypes.length) {
        diagnosticLines.push(`Subject-only candidates: ${result.fieldDiagnostics.subjectOnlyTypes.join(", ")}`);
      }
      if (result.fieldDiagnostics.descriptionOnlyTypes.length) {
        diagnosticLines.push(`Description-only candidates: ${result.fieldDiagnostics.descriptionOnlyTypes.join(", ")}`);
      }
      if (result.fieldDiagnostics.excludedTypes.length) {
        diagnosticLines.push(`Excluded by rule condition: ${result.fieldDiagnostics.excludedTypes.join(", ")}`);
      }

      const infoButton = document.createElement("button");
      infoButton.type = "button";
      infoButton.className = "diagnostic-info-button";
      infoButton.textContent = "i";
      infoButton.setAttribute("aria-label", `Field diagnostics for ticket ${result.requestId}`);
      infoButton.setAttribute("aria-expanded", "false");
      infoButton.dataset.diagnostics = diagnosticLines.join("\n");
      infoButton.addEventListener("mouseenter", () => {
        if (infoButton.dataset.pinned !== "true") showDiagnosticTooltip(infoButton);
      });
      infoButton.addEventListener("mouseleave", () => {
        if (infoButton.dataset.pinned !== "true") hideDiagnosticTooltip(infoButton);
      });
      infoButton.addEventListener("focus", () => showDiagnosticTooltip(infoButton));
      infoButton.addEventListener("blur", () => {
        if (infoButton.dataset.pinned !== "true") hideDiagnosticTooltip(infoButton);
      });
      infoButton.addEventListener("click", () => {
        const shouldPin = infoButton.dataset.pinned !== "true";
        infoButton.dataset.pinned = String(shouldPin);
        if (shouldPin) showDiagnosticTooltip(infoButton);
        else hideDiagnosticTooltip(infoButton);
      });
      diagnosticCell.appendChild(infoButton);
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
    state.selectedAlertTypes.clear();
    state.page = 1;
    elements.resultSearch.value = "";
    elements.resultFilters.forEach((button) => button.classList.toggle("active", button.dataset.filter === "all"));
    setAlertTypeFilterOpen(false);
    renderSummary();
    renderRulePerformance();
    renderAlertTypeFilterOptions();
    renderTicketResults();
    elements.reportSection.hidden = false;
    elements.reportSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function applyRequestIdHyperlinks(worksheet, results, originalHeaders) {
    const requestIdColumn = originalHeaders.findIndex((header) =>
      ["requestid", "ticketid", "requestnumber"].includes(normalizeHeader(header))
    );
    if (requestIdColumn < 0) return;

    results.forEach((result, rowIndex) => {
      const url = getSafeTicketUrl(result.requestIdUrl || "");
      if (!url) return;
      const cellAddress = XLSX.utils.encode_cell({ r: rowIndex + 1, c: requestIdColumn });
      const cell = worksheet[cellAddress];
      if (!cell) return;
      cell.l = {
        Target: url,
        Tooltip: `Open ticket ${result.requestId}`
      };
    });
  }

  function makeUniqueSheetName(value, usedNames) {
    const safeCharacters = Array.from(String(value || "Alert Type"))
      .map((character) => ":\\/?*[]".includes(character) ? " " : character)
      .join("");
    const base = safeCharacters
      .replace(/\s+/g, " ")
      .replace(/^'+|'+$/g, "")
      .trim()
      .slice(0, 31) || "Alert Type";

    let candidate = base;
    let suffixNumber = 2;
    while (usedNames.has(candidate.toLocaleLowerCase())) {
      const suffix = ` (${suffixNumber++})`;
      candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    }
    usedNames.add(candidate.toLocaleLowerCase());
    return candidate;
  }

  function addAlertTypeSheets(workbook, rulePerformance, outputHeaders, stateResults, toDetailRow, originalHeaders) {
    const usedNames = new Set(workbook.SheetNames.map((name) => name.toLocaleLowerCase()));

    rulePerformance.forEach((group) => {
      const matchingResults = stateResults.filter((result) =>
        result.matches.some((match) => match.typeKey === group.key)
      );
      const rows = matchingResults.map(toDetailRow);
      const worksheet = XLSX.utils.aoa_to_sheet([outputHeaders, ...rows]);

      applyRequestIdHyperlinks(worksheet, matchingResults, originalHeaders);

      worksheet["!cols"] = outputHeaders.map((header, columnIndex) => {
        const width = Math.max(
          String(header).length + 3,
          ...rows.slice(0, 100).map((row) => String(row[columnIndex] ?? "").length + 2)
        );
        return { wch: Math.min(60, Math.max(13, width)) };
      });

      if (outputHeaders.length) {
        worksheet["!autofilter"] = {
          ref: `A1:${XLSX.utils.encode_col(outputHeaders.length - 1)}${rows.length + 1}`
        };
      }

      const sheetName = makeUniqueSheetName(group.type, usedNames);
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    });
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
      "Description-only Alert Type Candidates", "Field Diagnostic",
      "Site24x7 Title", "Subject Country", "Title Country", "Country", "Country Match"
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
      result.fieldDiagnostics.message,
      result.site24x7Title || "",
      result.subjectCountry || "",
      result.titleCountry || "",
      result.country || "",
      result.countryMatchStatus || ""
    ];
    const ticketRows = state.results.map(toDetailRow);
    const classificationSheet = XLSX.utils.aoa_to_sheet([outputHeaders, ...ticketRows]);
    applyRequestIdHyperlinks(classificationSheet, state.results, originalHeaders);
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

    const multipleResults = state.results.filter((result) => result.matches.length > 1);
    const noMatchResults = state.results.filter((result) => result.matches.length === 0);
    const multipleRows = multipleResults.map(toDetailRow);
    const noMatchRows = noMatchResults.map(toDetailRow);
    const multipleSheet = XLSX.utils.aoa_to_sheet([outputHeaders, ...multipleRows]);
    const noMatchSheet = XLSX.utils.aoa_to_sheet([outputHeaders, ...noMatchRows]);
    applyRequestIdHyperlinks(multipleSheet, multipleResults, originalHeaders);
    applyRequestIdHyperlinks(noMatchSheet, noMatchResults, originalHeaders);
    XLSX.utils.book_append_sheet(workbook, multipleSheet, "Multiple Classifications");
    XLSX.utils.book_append_sheet(workbook, noMatchSheet, "No Match");

    const site24x7Results = state.results.filter((result) => result.isSite24x7);
    const countryStatusCount = (status) => site24x7Results.filter((result) => result.countryMatchStatus === status).length;
    const countryAuditHeading = [
      ["Site24x7 Country Capture Audit"],
      ["Source workbook", state.ticketFileName],
      ["Site24x7 tickets", site24x7Results.length],
      ["Country found in both Subject and Display Name", countryStatusCount("Both match")],
      ["Country found in Subject only", countryStatusCount("Subject only")],
      ["Country found in Display Name only", countryStatusCount("Title only")],
      ["Subject / Display Name country mismatch", countryStatusCount("Mismatch")],
      ["No country identifier found", countryStatusCount("Not found")],
      [],
      ["Request ID", "Subject", "Display Name / Title", "Subject Country", "Title Country", "Country", "Country Check", "Alert Type(s)"]
    ];
    const countryAuditRows = site24x7Results.map((result) => [
      result.requestId,
      result.subject,
      result.site24x7Title || "",
      result.subjectCountry || "",
      result.titleCountry || "",
      result.country || "",
      result.countryMatchStatus || "",
      result.matches.map((match) => match.type).join(" | ")
    ]);
    const countryAuditSheet = XLSX.utils.aoa_to_sheet([...countryAuditHeading, ...countryAuditRows]);
    countryAuditSheet["!cols"] = [
      { wch: 15 }, { wch: 58 }, { wch: 54 }, { wch: 20 },
      { wch: 20 }, { wch: 20 }, { wch: 28 }, { wch: 34 }
    ];
    const countryAuditHeaderRow = countryAuditHeading.length;
    if (countryAuditRows.length) {
      countryAuditSheet["!autofilter"] = {
        ref: "A" + countryAuditHeaderRow + ":H" + (countryAuditHeaderRow + countryAuditRows.length)
      };
    }
    site24x7Results.forEach((result, index) => {
      const cell = countryAuditSheet[XLSX.utils.encode_cell({ r: countryAuditHeaderRow + index, c: 0 })];
      const url = getSafeTicketUrl(result.requestIdUrl || "");
      if (cell && url) cell.l = { Target: url, Tooltip: "Open ticket " + result.requestId };
    });
    XLSX.utils.book_append_sheet(workbook, countryAuditSheet, "Site24x7 Countries");

    // Add one dedicated worksheet for each built-in alert type.
    // Tickets with multiple alert types appear in each applicable worksheet.
    addAlertTypeSheets(
      workbook,
      rulePerformance,
      outputHeaders,
      state.results,
      toDetailRow,
      originalHeaders
    );

    return workbook;
  }



  function downloadReport() {
    if (!state.hasReport || !window.XLSX) return;
    const workbook = buildExportWorkbook();
    XLSX.writeFile(workbook, "Ticket_Audit_Classification_Report.xlsx");
    showToast("Classification report exported to Excel.");
  }

  function openUploadModal() {
    if (!elements.uploadModal.open) elements.uploadModal.showModal();
  }

  function closeUploadModal() {
    if (elements.uploadModal.open) elements.uploadModal.close();
  }

  function resetAudit() {
    state.rules = DEFAULT_RULES.map((rule) => ({ ...rule }));
    state.tickets = [];
    state.results = [];
    state.ruleFileName = "Built-in sample rules";
    state.ticketFileName = "";
    state.activeFilter = "all";
    state.search = "";
    state.selectedAlertTypes.clear();
    state.page = 1;
    state.hasReport = false;
    elements.ticketsFile.value = "";
    elements.resultSearch.value = "";
    elements.ticketsStatus.textContent = "No ticket workbook selected";
    elements.ticketsDot.classList.remove("ready", "error");
    elements.reportSection.hidden = true;
    elements.runButton.disabled = true;
    openUploadModal();
    showToast(`Ready for a new audit with ${getRuleGroups(DEFAULT_RULES).length} alert types and ${DEFAULT_RULES.length} keyword pairs.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  elements.ticketsFile.addEventListener("change", (event) => handleTicketsUpload(event.target.files?.[0]));
  elements.runButton.addEventListener("click", () => {
    if (!state.tickets.length) return;
    closeUploadModal();
    renderReport();
    showToast(`Audit completed for ${state.tickets.length.toLocaleString()} ticket(s).`);
  });
  $("#download-report").addEventListener("click", downloadReport);
  $("#new-audit").addEventListener("click", resetAudit);
  elements.closeUpload.addEventListener("click", closeUploadModal);
  elements.uploadModal.addEventListener("click", (event) => {
    if (event.target === elements.uploadModal) closeUploadModal();
  });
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

  elements.alertTypeFilterButton.addEventListener("click", () => {
    const isOpen = elements.alertTypeFilterButton.getAttribute("aria-expanded") === "true";
    setAlertTypeFilterOpen(!isOpen);
  });

  elements.clearAlertTypeFilter.addEventListener("click", () => {
    state.selectedAlertTypes.clear();
    renderAlertTypeFilterOptions();
    state.page = 1;
    renderTicketResults();
  });

  document.addEventListener("click", (event) => {
    const filterRoot = $(".alert-type-filter");
    if (!filterRoot.contains(event.target)) setAlertTypeFilterOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setAlertTypeFilterOpen(false);
  });

  elements.resultFilters.forEach((button) => {
    button.addEventListener("click", () => {
      state.activeFilter = button.dataset.filter;
      state.page = 1;
      elements.resultFilters.forEach((filterButton) => filterButton.classList.toggle("active", filterButton === button));
      renderTicketResults();
    });
  });

  [$("#tickets-drop")].forEach((dropZone) => {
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
