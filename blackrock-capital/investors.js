(() => {
  const targetGold = 500;
  const allowedStatuses = new Set(["received", "confirmed", "expected"]);
  const statusLabels = {
    received: "Received",
    confirmed: "Confirmed",
    expected: "Expected",
  };
  const numberFormat = new Intl.NumberFormat("en-US");

  function parseCSV(text) {
    const records = [];
    let record = [];
    let field = "";
    let quoted = false;

    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else if (char === '"') {
          quoted = false;
        } else {
          field += char;
        }
      } else if (char === '"' && field.length === 0) {
        quoted = true;
      } else if (char === ",") {
        record.push(field.trim());
        field = "";
      } else if (char === "\n") {
        record.push(field.trim());
        if (record.some((value) => value !== "")) records.push(record);
        record = [];
        field = "";
      } else if (char !== "\r") {
        field += char;
      }
    }

    record.push(field.trim());
    if (record.some((value) => value !== "")) records.push(record);
    return records;
  }

  function makeCell(tag, text, className) {
    const cell = document.createElement(tag);
    cell.textContent = text;
    if (className) cell.className = className;
    return cell;
  }

  function amount(value) {
    return numberFormat.format(value) + " g";
  }

  function render(rows, invalidRows) {
    const totals = {
      received: { amount: 0, count: 0 },
      confirmed: { amount: 0, count: 0 },
      expected: { amount: 0, count: 0 },
    };
    const body = document.getElementById("investor-rows");
    body.replaceChildren();

    rows.forEach((investor) => {
      totals[investor.status].amount += investor.amount;
      totals[investor.status].count += 1;

      const row = document.createElement("tr");
      row.append(makeCell("td", investor.name, "partner-name"));
      row.append(makeCell("td", amount(investor.amount), "partner-amount"));
      const statusCell = document.createElement("td");
      statusCell.className = "partner-status";
      statusCell.append(makeCell("span", statusLabels[investor.status], "status-pill status-" + investor.status));
      row.append(statusCell);
      body.append(row);
    });

    const allAmount = Object.values(totals).reduce((sum, item) => sum + item.amount, 0);
    const allCount = rows.length;
    const received = totals.received.amount;
    const percent = Math.round((received / targetGold) * 100);
    const overTarget = Math.max(0, received - targetGold);
    const progress = document.getElementById("progress-fill");
    const progressTrack = document.getElementById("progress-track");

    document.getElementById("received-gold").textContent = numberFormat.format(received);
    document.getElementById("received-total").textContent = amount(totals.received.amount);
    document.getElementById("confirmed-total").textContent = amount(totals.confirmed.amount);
    document.getElementById("expected-total").textContent = amount(totals.expected.amount);
    document.getElementById("ledger-total").textContent = amount(allAmount);
    document.getElementById("received-count").textContent = totals.received.count + (totals.received.count === 1 ? " partner" : " partners");
    document.getElementById("confirmed-count").textContent = totals.confirmed.count + (totals.confirmed.count === 1 ? " partner" : " partners");
    document.getElementById("expected-count").textContent = totals.expected.count + (totals.expected.count === 1 ? " partner" : " partners");
    document.getElementById("ledger-count").textContent = allCount + (allCount === 1 ? " partner listed" : " partners listed");
    document.getElementById("progress-percent").textContent = numberFormat.format(percent) + "% of target";
    document.getElementById("round-status").lastChild.textContent = overTarget > 0 ? " TARGET EXCEEDED" : " OPEN THROUGH DEC 7";
    document.getElementById("round-footnote").textContent = overTarget > 0
      ? amount(overTarget) + " above target · " + amount(totals.confirmed.amount) + " confirmed · " + amount(totals.expected.amount) + " expected"
      : amount(Math.max(0, targetGold - received)) + " remaining · " + amount(totals.confirmed.amount) + " confirmed · " + amount(totals.expected.amount) + " expected";
    document.getElementById("ledger-note").textContent =
      "All amounts are in-game gold. Received: " + amount(totals.received.amount) +
      " · Confirmed: " + amount(totals.confirmed.amount) +
      " · Expected: " + amount(totals.expected.amount) + ". " +
      (invalidRows ? invalidRows + (invalidRows === 1 ? " invalid row was" : " invalid rows were") + " omitted." : "Statuses follow the supplied partner ledger.");

    progress.style.width = Math.min(100, Math.max(0, percent)) + "%";
    progressTrack.setAttribute("aria-label", amount(received) + " received against a " + amount(targetGold) + " target, " + numberFormat.format(percent) + " percent");
  }

  async function load() {
    const response = await fetch("investments.csv", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load investor ledger (" + response.status + ")");
    const records = parseCSV(await response.text());
    if (records.length < 2) throw new Error("Investor ledger has no entries");

    const headers = records[0].map((value) => value.toLowerCase());
    const nameColumn = headers.indexOf("display_name");
    const amountColumn = headers.indexOf("amount_gold");
    const statusColumn = headers.indexOf("status");
    if ([nameColumn, amountColumn, statusColumn].some((column) => column < 0)) {
      throw new Error("Investor ledger must include display_name, amount_gold, and status columns");
    }

    let invalidRows = 0;
    const investors = records.slice(1).map((record) => {
      const name = record[nameColumn]?.trim() ?? "";
      const rawAmount = record[amountColumn]?.trim() ?? "";
      const status = record[statusColumn]?.trim().toLowerCase() ?? "";
      const parsedAmount = Number(rawAmount);
      if (!name || !rawAmount || !Number.isSafeInteger(parsedAmount) || parsedAmount < 0 || !allowedStatuses.has(status)) {
        invalidRows += 1;
        return null;
      }
      return { name, amount: parsedAmount, status };
    }).filter(Boolean);

    if (!investors.length) throw new Error("Investor ledger has no valid entries");
    render(investors, invalidRows);
  }

  load().catch((error) => {
    document.getElementById("round-status").lastChild.textContent = " LEDGER UNAVAILABLE";
    document.getElementById("round-footnote").textContent = error.message;
    const body = document.getElementById("investor-rows");
    body.replaceChildren();
    const row = document.createElement("tr");
    row.append(makeCell("td", "The partner ledger could not be loaded.", "ledger-loading"));
    row.firstChild.colSpan = 3;
    body.append(row);
  });
})();
