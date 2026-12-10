(() => {
  const rows = [...document.querySelectorAll("#ticket-rows tr")];
  const search = document.querySelector("#search");
  const technicianFilter = document.querySelector("#technician-filter");
  const tabs = [...document.querySelectorAll(".tab")];
  const rowCount = document.querySelector("#row-count");
  const toast = document.querySelector("#toast");
  let activeFilter = "all";
  let toastTimer;

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function applyFilters() {
    const query = search.value.trim().toLowerCase();
    const technician = technicianFilter.value;
    let visible = 0;

    rows.forEach((row) => {
      const textMatches = row.textContent.toLowerCase().includes(query);
      const techMatches = technician === "all" || row.dataset.tech === technician;
      const statusMatches = activeFilter === "all"
        || (activeFilter === "pending" && row.dataset.status === "pending")
        || row.dataset.status === activeFilter;
      const show = textMatches && techMatches && statusMatches;
      row.hidden = !show;
      if (show) visible += 1;
    });

    rowCount.textContent = `Showing ${visible} of ${rows.length} sample tickets`;
  }

  search.addEventListener("input", applyFilters);
  technicianFilter.addEventListener("change", applyFilters);

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeFilter = tab.dataset.filter;
      tabs.forEach((item) => {
        const selected = item === tab;
        item.classList.toggle("active", selected);
        item.setAttribute("aria-current", selected ? "page" : "false");
      });
      applyFilters();
    });
  });

  document.querySelector("#new-audit").addEventListener("click", () => {
    showToast("New audit flow is coming soon.");
  });

  document.querySelector("#view-options").addEventListener("click", () => {
    showToast("You're viewing the default table layout.");
  });

  document.querySelector("#download").addEventListener("click", () => {
    showToast("Workbook export will be connected in a future update.");
  });

  document.querySelectorAll(".ticket-table tbody input[type='checkbox']").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const row = checkbox.closest("tr");
      row.classList.toggle("row-complete", checkbox.checked);
      showToast(checkbox.checked ? "Ticket marked as done." : "Ticket marked as not done.");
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
    document.querySelector("#clock").textContent = formatted;
  }

  updateClock();
  window.setInterval(updateClock, 1000);
  applyFilters();
})();