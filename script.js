/* ===================================
   Spendly - Expense Tracker Scripts
   =================================== */

// ---------- Config ----------
const CATEGORIES = {
  expense: {
    Food: { icon: "🍔", color: "#f97316" },
    Rent: { icon: "🏠", color: "#6366f1" },
    Transport: { icon: "🚗", color: "#06b6d4" },
    Shopping: { icon: "🛍️", color: "#ec4899" },
    Bills: { icon: "💡", color: "#eab308" },
    Entertainment: { icon: "🎬", color: "#8b5cf6" },
    Health: { icon: "💊", color: "#14b8a6" },
    Other: { icon: "📦", color: "#94a3b8" },
  },
  income: {
    Salary: { icon: "💼", color: "#12b76a" },
    Freelance: { icon: "💻", color: "#0ea5e9" },
    Gift: { icon: "🎁", color: "#f472b6" },
    Other: { icon: "💵", color: "#84cc16" },
  },
};

const LOCALES = { USD: "en-US", EUR: "de-DE", GBP: "en-GB", INR: "en-IN" };
const KEYS = { data: "spendly-transactions", currency: "spendly-currency", theme: "spendly-theme" };

// ---------- State ----------
let transactions = load(KEYS.data, []);
let currency = localStorage.getItem(KEYS.currency) || "USD";
let monthFilter = "all";
let typeFilter = "all";
let searchTerm = "";
let editingId = null;

// ---------- Helpers ----------
const $ = (id) => document.getElementById(id);

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save() {
  localStorage.setItem(KEYS.data, JSON.stringify(transactions));
}

function formatMoney(n) {
  return new Intl.NumberFormat(LOCALES[currency], { style: "currency", currency }).format(n);
}

// Escape user text before putting it into HTML (prevents XSS)
function escapeHTML(str) {
  return str.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Local date as YYYY-MM-DD (toISOString would use UTC and can give the wrong day)
function toISODate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toISODate(d);
}

function friendlyDate(iso) {
  if (iso === daysAgo(0)) return "Today";
  if (iso === daysAgo(1)) return "Yesterday";
  return parseDate(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function monthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const categoryInfo = (tx) => CATEGORIES[tx.type][tx.category] || CATEGORIES[tx.type].Other;

// ---------- Toast (with optional action button, used for "Undo") ----------
let toastTimer;
function toast(message, actionLabel, onAction) {
  const el = $("toast");
  el.innerHTML = `<span>${escapeHTML(message)}</span>`;
  if (actionLabel) {
    const btn = document.createElement("button");
    btn.textContent = actionLabel;
    btn.addEventListener("click", () => {
      onAction();
      el.classList.remove("show");
    });
    el.appendChild(btn);
  }
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), actionLabel ? 5000 : 2500);
}

// ---------- Form ----------
const form = $("txForm");

function selectedType() {
  return form.querySelector('input[name="type"]:checked').value;
}

function fillCategories(type, selected) {
  $("category").innerHTML = Object.entries(CATEGORIES[type])
    .map(([name, { icon }]) => `<option value="${name}" ${name === selected ? "selected" : ""}>${icon} ${name}</option>`)
    .join("");
}

form.querySelectorAll('input[name="type"]').forEach((radio) =>
  radio.addEventListener("change", () => fillCategories(selectedType()))
);

function resetForm() {
  editingId = null;
  form.reset();
  $("date").value = daysAgo(0);
  fillCategories("expense");
  $("formTitle").textContent = "Add transaction";
  $("submitBtn").textContent = "Add Transaction";
  $("cancelEdit").hidden = true;
  $("formError").textContent = "";
}

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const desc = $("desc").value.trim();
  const amount = Math.round(parseFloat($("amount").value) * 100) / 100;
  const date = $("date").value;

  let error = "";
  if (!desc) error = "Please enter a description.";
  else if (!amount || amount <= 0) error = "Please enter an amount greater than 0.";
  else if (!date) error = "Please choose a date.";

  $("formError").textContent = error;
  if (error) return;

  const data = { desc, amount, date, type: selectedType(), category: $("category").value };

  if (editingId) {
    transactions = transactions.map((t) => (t.id === editingId ? { ...t, ...data } : t));
    toast("Transaction updated");
  } else {
    transactions.push({ id: uid(), ...data });
    toast(`${data.type === "income" ? "Income" : "Expense"} added`);
  }

  save();
  resetForm();
  render();
});

$("cancelEdit").addEventListener("click", () => {
  resetForm();
  render();
});

function startEdit(id) {
  const tx = transactions.find((t) => t.id === id);
  if (!tx) return;
  editingId = id;

  form.querySelector(`input[name="type"][value="${tx.type}"]`).checked = true;
  fillCategories(tx.type, tx.category);
  $("desc").value = tx.desc;
  $("amount").value = tx.amount;
  $("date").value = tx.date;

  $("formTitle").textContent = "Edit transaction";
  $("submitBtn").textContent = "Save Changes";
  $("cancelEdit").hidden = false;
  $("formError").textContent = "";
  render();
  $("desc").focus();
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

function deleteTx(id) {
  const index = transactions.findIndex((t) => t.id === id);
  if (index === -1) return;
  const [removed] = transactions.splice(index, 1);
  if (editingId === id) resetForm();
  save();
  render();

  toast(`Deleted "${removed.desc}"`, "Undo", () => {
    transactions.splice(index, 0, removed);
    save();
    render();
  });
}

// ---------- Filters ----------
$("monthFilter").addEventListener("change", (e) => {
  monthFilter = e.target.value;
  render();
});

$("typeFilter").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  typeFilter = btn.dataset.type;
  $("typeFilter").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
  render();
});

$("searchInput").addEventListener("input", (e) => {
  searchTerm = e.target.value.trim().toLowerCase();
  render();
});

// ---------- List actions (event delegation) ----------
$("txList").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = btn.closest(".tx").dataset.id;
  if (btn.dataset.action === "edit") startEdit(id);
  if (btn.dataset.action === "delete") deleteTx(id);
});

// ---------- Render ----------
function renderMonthOptions() {
  const months = [...new Set(transactions.map((t) => t.date.slice(0, 7)))].sort().reverse();
  if (monthFilter !== "all" && !months.includes(monthFilter)) monthFilter = "all";

  $("monthFilter").innerHTML =
    `<option value="all">All time</option>` +
    months.map((m) => `<option value="${m}" ${m === monthFilter ? "selected" : ""}>${monthLabel(m)}</option>`).join("");
}

function renderSummary(list) {
  const income = list.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = list.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;
  const incomeN = list.filter((t) => t.type === "income").length;
  const expenseN = list.length - incomeN;

  $("balance").textContent = formatMoney(balance);
  $("totalIncome").textContent = formatMoney(income);
  $("totalExpense").textContent = formatMoney(expense);
  $("incomeCount").textContent = `${incomeN} transaction${incomeN === 1 ? "" : "s"}`;
  $("expenseCount").textContent = `${expenseN} transaction${expenseN === 1 ? "" : "s"}`;
  document.querySelector(".stat.balance").classList.toggle("negative", balance < 0);

  let note = "No data yet";
  if (income > 0) {
    const rate = Math.round((balance / income) * 100);
    note = rate >= 0 ? `You saved ${rate}% of your income` : `You overspent by ${Math.abs(rate)}%`;
  } else if (expense > 0) {
    note = "No income recorded in this period";
  }
  $("savingsRate").textContent = note;
}

function renderChart(list) {
  const totals = {};
  list.filter((t) => t.type === "expense").forEach((t) => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
  });

  const data = Object.entries(totals)
    .map(([label, value]) => ({ label, value, color: (CATEGORIES.expense[label] || CATEGORIES.expense.Other).color }))
    .sort((a, b) => b.value - a.value);

  const total = data.reduce((s, d) => s + d.value, 0);
  const hasData = total > 0;
  document.querySelector(".chart-wrap").hidden = !hasData;
  $("chartEmpty").hidden = hasData;
  if (!hasData) return;

  // Draw a doughnut chart on canvas (sharp on high-DPI screens)
  const canvas = $("chart");
  const size = 160;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const center = size / 2;
  const radius = center - 14;
  const gap = data.length > 1 ? 0.035 : 0;
  let start = -Math.PI / 2;

  ctx.lineWidth = 22;
  ctx.lineCap = "butt";
  data.forEach((d) => {
    const angle = (d.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(center, center, radius, start + gap / 2, start + Math.max(angle - gap / 2, gap / 2 + 0.001));
    ctx.strokeStyle = d.color;
    ctx.stroke();
    start += angle;
  });

  const styles = getComputedStyle(document.documentElement);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = styles.getPropertyValue("--muted").trim();
  ctx.font = "600 11px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("SPENT", center, center - 11);
  ctx.fillStyle = styles.getPropertyValue("--text").trim();
  ctx.font = "800 15px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(formatMoney(total), center, center + 8, radius * 1.5);

  $("legend").innerHTML = data
    .map(
      (d) => `<li>
        <span class="swatch" style="background:${d.color}"></span>
        <span>${CATEGORIES.expense[d.label]?.icon || ""} ${d.label}</span>
        <span class="pct">${Math.round((d.value / total) * 100)}%</span>
      </li>`
    )
    .join("");
}

function renderList(list) {
  const visible = list
    .filter((t) => typeFilter === "all" || t.type === typeFilter)
    .filter((t) => !searchTerm || t.desc.toLowerCase().includes(searchTerm) || t.category.toLowerCase().includes(searchTerm))
    .sort((a, b) => b.date.localeCompare(a.date));

  $("emptyState").hidden = transactions.length > 0;
  $("noResults").hidden = transactions.length === 0 || visible.length > 0;

  let html = "";
  let lastDate = null;
  visible.forEach((t) => {
    if (t.date !== lastDate) {
      html += `<li class="tx-date-group">${friendlyDate(t.date)}</li>`;
      lastDate = t.date;
    }
    const info = categoryInfo(t);
    const sign = t.type === "income" ? "+" : "−";
    html += `
      <li class="tx ${t.id === editingId ? "editing" : ""}" data-id="${t.id}">
        <span class="tx-icon" style="background:${info.color}22">${info.icon}</span>
        <div class="tx-main">
          <strong>${escapeHTML(t.desc)}</strong>
          <small>${escapeHTML(t.category)}</small>
        </div>
        <span class="tx-amount ${t.type}">${sign}${formatMoney(t.amount)}</span>
        <div class="tx-actions">
          <button data-action="edit" aria-label="Edit ${escapeHTML(t.desc)}">✏️</button>
          <button data-action="delete" class="delete" aria-label="Delete ${escapeHTML(t.desc)}">🗑️</button>
        </div>
      </li>`;
  });

  $("txList").innerHTML = html;
}

function render() {
  renderMonthOptions();
  const inPeriod = monthFilter === "all" ? transactions : transactions.filter((t) => t.date.startsWith(monthFilter));
  renderSummary(inPeriod);
  renderChart(inPeriod);
  renderList(inPeriod);
}

// ---------- Export CSV ----------
$("exportBtn").addEventListener("click", () => {
  if (!transactions.length) return toast("Nothing to export yet");

  const quote = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [
    ["Date", "Type", "Category", "Description", "Amount"],
    ...[...transactions]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => [t.date, t.type, t.category, t.desc, (t.type === "expense" ? -t.amount : t.amount).toFixed(2)]),
  ];
  const csv = rows.map((r) => r.map(quote).join(",")).join("\n");

  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: `spendly-${daysAgo(0)}.csv` });
  link.click();
  URL.revokeObjectURL(url);
  toast("CSV downloaded");
});

// ---------- Clear all ----------
$("clearBtn").addEventListener("click", () => {
  if (!transactions.length) return;
  if (!confirm("Delete all transactions? This cannot be undone.")) return;
  transactions = [];
  save();
  resetForm();
  render();
  toast("All transactions cleared");
});

// ---------- Sample data ----------
$("sampleBtn").addEventListener("click", () => {
  const sample = [
    [0, "income", "Salary", "Monthly salary", 3200],
    [1, "expense", "Food", "Grocery shopping", 86.4],
    [2, "expense", "Transport", "Fuel", 45],
    [3, "income", "Freelance", "Logo design project", 450],
    [4, "expense", "Entertainment", "Movie night", 28.5],
    [5, "expense", "Bills", "Electricity bill", 74.2],
    [7, "expense", "Shopping", "New running shoes", 89.99],
    [9, "expense", "Food", "Dinner with friends", 52],
    [12, "expense", "Health", "Pharmacy", 18.75],
    [14, "expense", "Rent", "Apartment rent", 1100],
    [33, "income", "Salary", "Monthly salary", 3200],
    [35, "expense", "Rent", "Apartment rent", 1100],
    [37, "expense", "Food", "Grocery shopping", 94.1],
    [40, "income", "Gift", "Birthday gift", 100],
    [42, "expense", "Bills", "Internet bill", 39.99],
    [45, "expense", "Transport", "Train pass", 60],
  ];
  transactions = sample.map(([ago, type, category, desc, amount]) => ({ id: uid(), date: daysAgo(ago), type, category, desc, amount }));
  save();
  render();
  toast("Sample data loaded");
});

// ---------- Currency & theme ----------
$("currencySelect").value = currency;
$("currencySelect").addEventListener("change", (e) => {
  currency = e.target.value;
  localStorage.setItem(KEYS.currency, currency);
  render();
});

function updateThemeIcon() {
  const dark = document.documentElement.dataset.theme === "dark";
  $("themeToggle").textContent = dark ? "☀️" : "🌙";
  $("themeToggle").setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
}

$("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem(KEYS.theme, next);
  updateThemeIcon();
  render(); // redraw chart text in the new colours
});

// Redraw the chart once the web font has loaded so its text uses the right font
document.fonts?.ready.then(render);

// ---------- Init ----------
updateThemeIcon();
resetForm();
render();
