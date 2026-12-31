"use strict";
/* BillKhaata v0.4.0 — local-first GST invoice studio.
   All data stays in localStorage. Pure money/date logic: js/core.js.
   UPI QR codes: js/qr.js (original encoder, no dependencies). */
const BK = window.BKCore;
const KEY = "billkhaata-v1";
const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry","Outside India"];
const THEMES = [["classic", "Ledger green", "#0c3b2e"], ["ink", "Ink minimal", "#1a1a1a"], ["royal", "Royal indigo", "#2b2a6b"]];
const EXPENSE_CATS = ["Software & tools","Hosting & domains","Contractor help","Marketing","Travel","Office & supplies","Taxes & fees","Other"];
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = iso => iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {day:"numeric", month:"short", year:"numeric"}) : "—";
const { paise, inr, inr0 } = BK;

/* Inline SVG icons — one stroke style, drawn for BillKhaata. */
const ICONS = {
  billed: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h6M9 16h4"/>',
  collected: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.5 2.5 2.5 4.5-5.5"/>',
  outstanding: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  overdue: '<path d="M12 4 2.8 20h18.4z" stroke-linejoin="round"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h12A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-12A2.5 2.5 0 0 1 4 16.5z"/><path d="M4 10h17"/><circle cx="16.8" cy="14.6" r="1.15" fill="currentColor" stroke="none"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  bulb: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 1 3.6 10.8c-.7.6-1.1 1.2-1.1 2.2h-5c0-1-.4-1.6-1.1-2.2A6 6 0 0 1 12 3z"/>',
  invoice: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h6M9 16h6"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M3.5 20c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 15.2c2.1.3 3.6 1.9 4 4.3"/>',
  shield: '<path d="M12 3.5 5 6v5.5c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z" stroke-linejoin="round"/><path d="m9 11.8 2.2 2.2L15.5 9.5"/>'
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
const avatarCls = name => "avatar av-" + ([...String(name || "?")].reduce((s, c) => s + c.charCodeAt(0), 0) % 6);
const initialOf = name => esc((String(name || "?").trim().charAt(0) || "?").toUpperCase());
const avatar = name => `<span class="${avatarCls(name)}" aria-hidden="true">${initialOf(name)}</span>`;

function sampleState() {
  const c1 = uid(), c2 = uid(), c3 = uid(), c4 = uid(), c5 = uid();
  const inv = (number, clientId, daysAgo, dueIn, placeOfSupply, status, discountPct, items, extra = {}) => ({
    id: uid(), number, clientId, date: BK.addDays(today(), -daysAgo),
    due: BK.addDays(today(), dueIn), placeOfSupply, status, discountPct,
    notes: "", payments: [], amountReceived: 0, recurring: false, items, ...extra
  });
  const exp = (daysAgo, category, rupees, note) => ({ id: uid(), date: BK.addDays(today(), -daysAgo), category, amount: paise(rupees), note });
  return {
    seq: 111,
    business: { name:"Aarav Design Studio", address:"CG Road, Ahmedabad, Gujarat", gstin:"", state:"Gujarat", email:"hello@example.com", upi:"yourstudio@okbank", bank:"", prefix:"INV-", theme:"classic", terms:"Payment due within 14 days. Thank you for your business." },
    clients: [
      { id:c1, name:"Sharma Textiles", contact:"Priya Sharma", email:"priya@example.com", phone:"", address:"Surat, Gujarat", gstin:"", state:"Gujarat" },
      { id:c2, name:"Northwind Retail", contact:"Alex Morgan", email:"alex@example.com", phone:"", address:"Mumbai, Maharashtra", gstin:"", state:"Maharashtra" },
      { id:c3, name:"Cafe Aroma", contact:"", email:"hello@example.com", phone:"", address:"Ahmedabad, Gujarat", gstin:"", state:"Gujarat" },
      { id:c4, name:"FitTrack Studio", contact:"Rohan Mehta", email:"rohan@example.com", phone:"", address:"Pune, Maharashtra", gstin:"", state:"Maharashtra" },
      { id:c5, name:"GreenLeaf Organics", contact:"Meera Nair", email:"meera@example.com", phone:"", address:"Kochi, Kerala", gstin:"", state:"Kerala" }
    ],
    invoices: [
      inv("INV-110", c4, 6, 8, "Maharashtra", "sent", 0,
        [{desc:"Monthly retainer — app maintenance & support", sac:"998314", qty:1, rate:25000, gst:18}],
        { recurring:true, notes:"Recurring monthly retainer." }),
      inv("INV-109", c2, 12, 2, "Maharashtra", "sent", 5,
        [{desc:"Website design & development", sac:"998314", qty:1, rate:60000, gst:18},
         {desc:"Monthly maintenance", sac:"998314", qty:1, rate:5000, gst:18}],
        { notes:"Includes 30 days support.",
          payments:[{id:uid(), date:BK.addDays(today(),-4), amount:4000000, note:"Advance via UPI"}],
          amountReceived:4000000 }),
      inv("INV-108", c3, 40, -26, "Gujarat", "sent", 0,
        [{desc:"Social media creatives (pack of 12)", sac:"998361", qty:1, rate:12000, gst:18}]),
      inv("INV-107", c1, 10, 4, "Gujarat", "paid", 0,
        [{desc:"AI automation setup", sac:"998314", qty:1, rate:45000, gst:18}]),
      inv("INV-106", c5, 58, -44, "Kerala", "paid", 0,
        [{desc:"E-commerce store setup", sac:"998314", qty:1, rate:38000, gst:18},
         {desc:"Product photography (20 SKUs)", sac:"998361", qty:1, rate:9000, gst:18}]),
      inv("INV-105", c4, 66, -52, "Maharashtra", "paid", 0,
        [{desc:"Monthly retainer — app maintenance & support", sac:"998314", qty:1, rate:25000, gst:18}],
        { recurring:true }),
      inv("INV-104", c2, 92, -78, "Maharashtra", "paid", 0,
        [{desc:"Brand identity & logo suite", sac:"998361", qty:1, rate:30000, gst:18}]),
      inv("INV-103", c1, 118, -104, "Gujarat", "paid", 0,
        [{desc:"WhatsApp order automation", sac:"998314", qty:1, rate:22000, gst:18}]),
      inv("INV-102", c3, 146, -132, "Gujarat", "paid", 0,
        [{desc:"Menu design & print creatives", sac:"998361", qty:1, rate:8500, gst:18}]),
      inv("INV-101", c5, 168, -154, "Kerala", "paid", 0,
        [{desc:"Landing page + lead form", sac:"998314", qty:1, rate:15000, gst:18}])
    ],
    expenses: [
      exp(3, "Software & tools", 1499, "Design + AI tool subscriptions"),
      exp(9, "Hosting & domains", 899, "Client site hosting (monthly)"),
      exp(16, "Contractor help", 8000, "Freelance illustrator — Cafe Aroma pack"),
      exp(24, "Marketing", 2500, "Portfolio ads test"),
      exp(38, "Software & tools", 1499, "Design + AI tool subscriptions"),
      exp(52, "Travel", 1800, "Client meeting, Surat")
    ]
  };
}
/* v0.4.0 multi-business: localStorage holds a root object with one
   workspace per business (own letterhead, clients, invoices, expenses).
   `state` always points at the active workspace, so the rest of the app
   reads state.business / state.invoices exactly as before. v0.1-v0.3
   single-business data and backups migrate into one workspace. */
function blankWorkspace(name) {
  return { id: uid(), seq: 101,
    business: { name: name || "New business", address: "", gstin: "", state: "Gujarat",
      email: "", upi: "", bank: "", prefix: "INV-", theme: "classic",
      terms: "Payment due within 14 days. Thank you for your business." },
    clients: [], invoices: [], expenses: [] };
}
function normaliseState(s) {
  if (!Array.isArray(s.clients)) s.clients = [];
  if (!Array.isArray(s.expenses)) s.expenses = [];
  if (!s.business.theme) s.business.theme = "classic";
  s.invoices.forEach(i => {
    if (!Array.isArray(i.payments)) i.payments = [];
    if (typeof i.amountReceived !== "number")
      i.amountReceived = i.status === "paid" ? BK.totals(i, s.business.state).grand : 0;
    if (typeof i.recurring !== "boolean") i.recurring = false;
  });
  return s;
}
function migrateRoot(data) {
  if (data && Array.isArray(data.workspaces) && data.workspaces.length) {
    data.workspaces.forEach(w => { if (!w.id) w.id = uid(); normaliseState(w); });
    if (!data.workspaces.some(w => w.id === data.activeId)) data.activeId = data.workspaces[0].id;
    return data;
  }
  if (data && data.business && Array.isArray(data.invoices)) {
    const ws = normaliseState(data); ws.id = ws.id || uid();
    return { version: 2, activeId: ws.id, workspaces: [ws] };
  }
  const ws = normaliseState(sampleState()); ws.id = uid();
  return { version: 2, activeId: ws.id, workspaces: [ws] };
}
let root;
try { root = migrateRoot(JSON.parse(localStorage.getItem(KEY))); }
catch { root = migrateRoot(null); }
let state = root.workspaces.find(w => w.id === root.activeId);
const save = () => localStorage.setItem(KEY, JSON.stringify(root));
save();
function switchBusiness(id) {
  const ws = root.workspaces.find(w => w.id === id);
  if (!ws || ws === state) { refreshChrome(); return; }
  root.activeId = id; state = ws; draft = null; editingId = null;
  save(); toast("Switched to " + (ws.business.name || "business"));
  show(view === "editor" ? "dashboard" : view);
}
function addBusiness() {
  const ws = blankWorkspace("New business");
  root.workspaces.push(ws);
  switchBusiness(ws.id);
  show("settings");
  toast("New business added — fill in its details");
}
function deleteBusiness(id) {
  if (root.workspaces.length < 2) return;
  const ws = root.workspaces.find(w => w.id === id);
  if (!confirm(`Delete business "${ws.business.name}" and ALL its invoices, clients and expenses from this browser? This cannot be undone.`)) return;
  root.workspaces = root.workspaces.filter(w => w.id !== id);
  if (state.id === id) { state = root.workspaces[0]; root.activeId = state.id; }
  save(); show("settings"); toast("Business deleted");
}

let view = "dashboard", statusFilter = "all", editingId = null, draft = null;

/* ---------- money helpers bound to current business ---------- */
const totals = inv => BK.totals(inv, state.business.state);
const receivedOf = inv => BK.receivedOf(inv, totals(inv).grand);
const balanceOf = inv => BK.balanceOf(inv, totals(inv).grand);
const effStatus = inv => BK.effStatus(inv, state.business.state, today());
const clientOf = inv => state.clients.find(c => c.id === inv.clientId) || { name:"(deleted client)" };
const STATUS_LABEL = { draft:"Draft", sent:"Sent", partial:"Partially paid", paid:"Paid", overdue:"Overdue" };
function badge(inv) {
  const s = effStatus(inv);
  let html = `<span class="badge b-${s}">${STATUS_LABEL[s]}</span>`;
  if (s === "overdue" && BK.isPartial(inv, totals(inv).grand))
    html += ` <span class="badge b-partial">Partially paid</span>`;
  if (inv.recurring) html += ` <span class="badge b-recurring" title="Recurring monthly invoice">↻ Monthly</span>`;
  return html;
}
function dueChip(inv) {
  if (effStatus(inv) === "paid" || !inv.due) return "";
  const d = BK.daysBetween(today(), inv.due);
  if (d < 0) return `<span class="due-chip late">${-d}d overdue</span>`;
  if (d === 0) return `<span class="due-chip soon">Due today</span>`;
  if (d <= 7) return `<span class="due-chip soon">Due in ${d}d</span>`;
  return `<span class="due-chip">Due in ${d}d</span>`;
}
function amountInWords(rupees) {
  const ones = ["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
  const tens = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
  const two = n => n < 20 ? ones[n] : tens[Math.floor(n/10)] + (n % 10 ? " " + ones[n % 10] : "");
  const three = n => (Math.floor(n/100) ? ones[Math.floor(n/100)] + " Hundred" + (n % 100 ? " " : "") : "") + (n % 100 ? two(n % 100) : "");
  let n = Math.round(rupees); if (!n) return "Zero Rupees Only";
  const parts = [];
  const crore = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  const thousand = Math.floor(n / 1e3); n %= 1e3;
  if (crore) parts.push(three(crore) + " Crore");
  if (lakh) parts.push(two(lakh) + " Lakh");
  if (thousand) parts.push(two(thousand) + " Thousand");
  if (n) parts.push(three(n));
  return parts.join(" ") + " Rupees Only";
}
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.add("hidden"), 2800); }
function download(name, text, type="application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch { toast("Copy failed — select the text manually"); }
}
const upiLink = inv => BK.upiLink(state.business, inv, Math.max(balanceOf(inv), 0) || totals(inv).grand);

function recordPayment(inv, amountPaise, date, note) {
  if (!Array.isArray(inv.payments)) inv.payments = [];
  inv.payments.push({ id: uid(), date: date || today(), amount: Math.round(amountPaise), note: note || "" });
  inv.amountReceived = receivedOf(inv);
  if (balanceOf(inv) <= 0 && inv.status !== "draft") inv.status = "paid";
}
function markPaid(inv) {
  const bal = balanceOf(inv);
  if (bal > 0) recordPayment(inv, bal, today(), "Marked paid");
  inv.status = "paid";
}
function generateNext(inv) {
  const copy = BK.nextRecurring(inv);
  copy.id = uid();
  copy.number = state.business.prefix + (state.seq++);
  state.invoices.unshift(copy);
  save(); refreshChrome();
  toast(`Generated ${copy.number} for ${fmtDate(copy.date)} — review and send`);
  return copy;
}
function refreshChrome() {
  const b = state.business;
  $("#sideBiz").innerHTML = `${avatar(b.name)}<div><strong>${esc(b.name || "Your business")}</strong><small>${esc(b.state || "")}${b.gstin ? " · GSTIN saved" : " · add GSTIN in Settings"}</small></div>`;
  const sel = $("#bizSwitch");
  if (sel) {
    const sig = root.workspaces.map(w => w.id + ":" + w.business.name).join("|");
    if (sel.dataset.sig !== sig) {
      sel.innerHTML = root.workspaces.map(w =>
        `<option value="${w.id}">${esc(w.business.name || "Business")}</option>`).join("");
      sel.dataset.sig = sig;
    }
    sel.value = state.id;
    sel.style.display = root.workspaces.length > 1 ? "" : "none";
  }
  const open = state.invoices.filter(i => i.status !== "draft" && balanceOf(i) > 0).length;
  $("#navInvoiceCount").textContent = open || "";
  $("#navClientCount").textContent = state.clients.length || "";
}

/* ---------- views ---------- */
const TITLES = {
  dashboard:["Dashboard","Bill clients, track who paid, chase who hasn't."],
  invoices:["Invoices","Every invoice, its status, and what is still owed."],
  clients:["Clients","Saved once, reused on every invoice."],
  expenses:["Expenses","What the business spends — and what it actually keeps."],
  settings:["Business settings","Your details appear on every invoice."],
  editor:["Invoice editor","Live preview — print or save as PDF when ready."]
};
function show(v) {
  view = v;
  $$(".nav").forEach(b => b.classList.toggle("active", b.dataset.view === v));
  ["dashboard","invoices","clients","expenses","settings","editor"].forEach(x => $("#view-" + x).classList.toggle("hidden", x !== v));
  $("#pageTitle").textContent = TITLES[v][0]; $("#pageSub").textContent = TITLES[v][1];
  hideSearchResults();
  if (v === "dashboard") renderDashboard();
  if (v === "invoices") renderInvoices();
  if (v === "clients") renderClients();
  if (v === "expenses") renderExpenses();
  if (v === "settings") renderSettings();
  refreshChrome();
  window.scrollTo({ top: 0 });
}
$$(".nav").forEach(b => b.addEventListener("click", () => show(b.dataset.view)));
$("#bizSwitch").addEventListener("change", e => switchBusiness(e.target.value));
$("#sideBiz").addEventListener("click", () => show("settings"));
$("#sideBiz").title = "Business settings — switch or add businesses";

function invoiceRows(list, emptyMsg) {
  if (!list.length) return `<div class="empty"><div class="empty-mark">${icon("invoice")}</div><h3>${emptyMsg || "No invoices here yet"}</h3><p>Press <strong>N</strong> or “New invoice” to bill your first client — it takes about a minute.</p><button class="primary" data-empty-new>+ New invoice</button></div>`;
  return `<div class="card table-card"><table class="inv-table"><thead><tr><th>Invoice</th><th>Client</th><th>Issued</th><th>Due</th><th class="right">Amount</th><th>Status</th><th><span class="hidden">Actions</span></th></tr></thead><tbody>
  ${list.map(inv => {
    const t = totals(inv), bal = balanceOf(inv), rec = receivedOf(inv), c = clientOf(inv);
    const dueGen = BK.recurringDueToGenerate(inv, today());
    return `<tr>
    <td><span class="inv-num">${esc(inv.number)}</span>${dueGen ? `<br><span class="hint">↻ Next month due to generate</span>` : ""}</td>
    <td><div class="cell-client">${avatar(c.name)}<strong>${esc(c.name)}</strong></div></td>
    <td class="nowrap">${fmtDate(inv.date)}</td>
    <td class="nowrap">${fmtDate(inv.due)}<br>${dueChip(inv)}</td>
    <td class="right"><span class="amt-cell">${inr(t.grand)}</span>${rec > 0 && bal > 0 ? `<br><span class="hint">${inr(bal)} balance due</span>` : ""}</td>
    <td>${badge(inv)}</td>
    <td><div class="row-actions">
      <button data-act="edit" data-id="${inv.id}" class="primary-act">Open</button>
      ${inv.status === "sent" && bal > 0 ? `<button data-act="remind" data-id="${inv.id}">Remind</button>` : ""}
      ${inv.recurring ? `<button data-act="next" data-id="${inv.id}">Generate next</button>` : ""}
      ${effStatus(inv) !== "paid" ? `<button data-act="paid" data-id="${inv.id}">Mark paid</button>` : ""}
      <button data-act="dup" data-id="${inv.id}">Duplicate</button>
      <button data-act="del" data-id="${inv.id}" class="danger">Delete</button>
    </div></td></tr>`;
  }).join("")}
  </tbody></table></div>`;
}
function bindRowActions(root) {
  $$("[data-empty-new]", root).forEach(b => b.addEventListener("click", () => openEditor(null)));
  $$("[data-act]", root).forEach(b => b.addEventListener("click", () => {
    const inv = state.invoices.find(i => i.id === b.dataset.id); if (!inv) return;
    if (b.dataset.act === "edit") openEditor(inv.id);
    if (b.dataset.act === "remind") reminderModal(inv);
    if (b.dataset.act === "next") { generateNext(inv); show(view); }
    if (b.dataset.act === "paid") { markPaid(inv); save(); toast(inv.number + " marked paid — nicely done"); show(view); }
    if (b.dataset.act === "dup") {
      const copy = JSON.parse(JSON.stringify(inv));
      copy.id = uid(); copy.number = state.business.prefix + (state.seq++);
      copy.date = today(); copy.due = BK.addDays(today(), 14); copy.status = "draft";
      copy.payments = []; copy.amountReceived = 0;
      state.invoices.unshift(copy); save(); toast("Duplicated as " + copy.number); show(view);
    }
    if (b.dataset.act === "del" && confirm("Delete invoice " + inv.number + "? This cannot be undone.")) {
      state.invoices = state.invoices.filter(i => i.id !== inv.id); save(); toast("Deleted " + inv.number); show(view);
    }
  }));
}

/* Month buckets for chart / deltas / sparklines. */
function monthSeries(n) {
  const live = state.invoices.filter(i => i.status !== "draft");
  return [...Array(n)].map((_, k) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (n - 1 - k));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const inMonth = live.filter(i => (i.date || "").startsWith(key));
    return {
      key, label: d.toLocaleDateString("en-IN", { month: "short" }),
      billed: inMonth.reduce((s, i) => s + totals(i).grand, 0),
      collected: live.reduce((s, i) => s + (i.payments || [])
        .filter(p => (p.date || "").startsWith(key)).reduce((a, p) => a + (p.amount || 0), 0), 0)
        + inMonth.filter(i => i.status === "paid" && !(i.payments || []).length)
          .reduce((s, i) => s + totals(i).grand, 0)
    };
  });
}
function deltaPill(cur, prev, invert) {
  if (!prev && !cur) return `<span class="delta flat">— vs last month</span>`;
  if (!prev) return `<span class="delta up">New this month</span>`;
  const pct = Math.round((cur - prev) / prev * 100);
  const good = invert ? pct <= 0 : pct >= 0;
  return `<span class="delta ${pct === 0 ? "flat" : good ? "up" : "down"}">${pct > 0 ? "▲" : pct < 0 ? "▼" : "—"} ${Math.abs(pct)}% vs last month</span>`;
}
function sparkline(values, color) {
  const w = 92, h = 30, max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (w - 4) + 2},${h - 3 - (v / max) * (h - 8)}`).join(" ");
  const last = pts.split(" ").pop().split(",");
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="${color}"/></svg>`;
}
function chartSvg(months) {
  const W = 680, H = 296, padL = 52, padR = 14, padT = 26, padB = 34;
  const iw = W - padL - padR, ih = H - padT - padB;
  const maxRaw = Math.max(...months.map(m => Math.max(m.billed, m.collected)), 1);
  const pow = Math.pow(10, Math.floor(Math.log10(maxRaw)));
  const max = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(f => f * pow).find(v => v >= maxRaw * 1.08) || 10 * pow;
  const axisFmt = v => v >= 1000000000 ? "₹" + (v / 1000000000).toFixed(v % 1000000000 ? 1 : 0) + "Cr"
    : v >= 10000000 ? "₹" + (v / 10000000).toFixed(v % 10000000 ? 1 : 0) + "L"
    : v >= 100000 ? "₹" + Math.round(v / 100000) + "k" : inr0(v);
  const y = v => padT + ih - (v / max) * ih;
  const slot = iw / months.length, bw = Math.min(52, slot * 0.52);
  const grid = [0, .25, .5, .75, 1].map(f => {
    const gy = y(max * f);
    return `<line class="chart-grid" x1="${padL}" x2="${W - padR}" y1="${gy}" y2="${gy}"/><text class="chart-label" x="${padL - 9}" y="${gy + 4}" text-anchor="end">${f === 0 ? "0" : axisFmt(max * f)}</text>`;
  }).join("");
  const bars = months.map((m, i) => {
    const cx = padL + slot * i + slot / 2, bh = Math.max(3, (m.billed / max) * ih);
    return `<rect class="chart-bar ${i === months.length - 1 ? "current" : ""}" x="${cx - bw / 2}" y="${padT + ih - bh}" width="${bw}" height="${bh}" rx="7"><title>${m.label}: billed ${inr(m.billed)}, collected ${inr(m.collected)}</title></rect>
      ${m.billed ? `<text class="chart-val" x="${cx}" y="${padT + ih - bh - 8}" text-anchor="middle">${inr0(m.billed)}</text>` : ""}
      <text class="chart-label" x="${cx}" y="${H - 10}" text-anchor="middle">${m.label}</text>`;
  }).join("");
  const linePts = months.map((m, i) => `${padL + slot * i + slot / 2},${y(m.collected)}`).join(" ");
  const dots = months.map((m, i) => `<circle class="chart-dot" cx="${padL + slot * i + slot / 2}" cy="${y(m.collected)}" r="4.5"><title>${m.label}: collected ${inr(m.collected)}</title></circle>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Billed versus collected, last 6 months">${grid}${bars}<polyline class="chart-line" points="${linePts}"/>${dots}</svg>`;
}

function renderDashboard() {
  const invs = state.invoices;
  const live = invs.filter(i => i.status !== "draft");
  const billed = live.reduce((s, i) => s + totals(i).grand, 0);
  const collected = live.reduce((s, i) => s + Math.min(receivedOf(i), totals(i).grand), 0);
  const outstandingList = live.filter(i => balanceOf(i) > 0);
  const outstanding = outstandingList.reduce((s, i) => s + balanceOf(i), 0);
  const overdue = invs.filter(i => effStatus(i) === "overdue");
  const overdueAmt = overdue.reduce((s, i) => s + balanceOf(i), 0);
  const months = monthSeries(6);
  const cur = months[5], prev = months[4];
  const collectRate = billed ? Math.round(collected / billed * 100) : 0;
  const aging = BK.agingBuckets(outstandingList.map(i => ({ due: i.due, balance: balanceOf(i) })), today());
  const exp = BK.expenseSummary(state.expenses, collected, today().slice(0, 7));
  const dueSoon = [...outstandingList].sort((a, b) => (a.due || "").localeCompare(b.due || "")).slice(0, 5);
  const recurringDue = invs.filter(i => BK.recurringDueToGenerate(i, today()));
  const agingRows = [
    ["Not due yet", aging.current, "#0e7c5c"],
    ["1–30 days overdue", aging.d1_30, "#f0bc4a"],
    ["31–60 days overdue", aging.d31_60, "#e08a1e"],
    ["60+ days overdue", aging.d61plus, "#b3261e"]
  ];
  $("#view-dashboard").innerHTML = `
    <div class="stats">
      <div class="stat has-spark">
        <div class="stat-top"><small>Total billed</small><span class="icon-chip chip-green">${icon("billed")}</span></div>
        <strong>${inr0(billed)}</strong>
        <div class="stat-sub">${deltaPill(cur.billed, prev.billed)}<span>${invs.length} invoices</span></div>
        ${sparkline(months.map(m => m.billed), "#0e7c5c")}
      </div>
      <div class="stat has-spark">
        <div class="stat-top"><small>Collected</small><span class="icon-chip chip-blue">${icon("collected")}</span></div>
        <strong>${inr0(collected)}</strong>
        <div class="stat-sub">${deltaPill(cur.collected, prev.collected)}<span>${collectRate}% of billed</span></div>
        ${sparkline(months.map(m => m.collected), "#d99e22")}
      </div>
      <div class="stat">
        <div class="stat-top"><small>Outstanding</small><span class="icon-chip chip-gold">${icon("outstanding")}</span></div>
        <strong>${inr0(outstanding)}</strong>
        <div class="stat-sub"><span>${outstandingList.length} invoice${outstandingList.length === 1 ? "" : "s"} waiting on clients</span></div>
        <div class="progress" title="${collectRate}% collected"><i style="width:${collectRate}%"></i></div>
      </div>
      <div class="stat">
        <div class="stat-top"><small>Overdue</small><span class="icon-chip chip-red">${icon("overdue")}</span></div>
        <strong>${overdue.length ? inr0(overdueAmt) : "₹0"}</strong>
        <div class="stat-sub">${overdue.length
          ? `<span class="delta down">${overdue.length} invoice${overdue.length === 1 ? "" : "s"} past due</span><span>oldest ${Math.max(...overdue.map(i => BK.daysBetween(i.due, today())))}d late</span>`
          : `<span class="delta up">Nothing overdue</span><span>everyone is on time</span>`}</div>
      </div>
    </div>

    <div class="two">
      <div class="card">
        <div class="card-head"><div><h3>Cash flow</h3><p class="card-sub" style="margin:0">Billed vs collected, last 6 months</p></div>
        <div class="chart-legend"><span><i class="legend-billed"></i>Billed</span><span><i class="legend-collected"></i>Collected</span></div></div>
        <div class="chart-wrap">${chartSvg(months)}</div>
      </div>
      <div class="card">
        <div class="card-head"><div><h3>Needs follow-up</h3><p class="card-sub" style="margin:0">Soonest due first — one tap to remind</p></div></div>
        ${dueSoon.length ? dueSoon.map(i => `<div class="follow-row">
          <div class="follow-who">${avatar(clientOf(i).name)}<div><strong>${esc(i.number)}</strong> · ${esc(clientOf(i).name)}<div class="sub">due ${fmtDate(i.due)}</div></div></div>
          <div class="follow-side"><span class="follow-amt">${inr0(balanceOf(i))}</span>${dueChip(i)}<button class="mini" data-remind="${i.id}">Remind</button></div>
        </div>`).join("") : `<div class="insight">${icon("collected")}<p><strong>All clear.</strong> Nothing outstanding — every sent invoice is paid.</p></div>`}
        ${recurringDue.length ? `<h3 style="margin:18px 0 4px">Recurring due to generate</h3>${recurringDue.map(i => `<div class="follow-row">
          <div class="follow-who">${avatar(clientOf(i).name)}<div><strong>${esc(i.number)}</strong> · ${esc(clientOf(i).name)}<div class="sub">↻ Monthly · next period ${fmtDate(BK.addMonths(i.date, 1))}</div></div></div>
          <button class="mini" data-gennext="${i.id}">Generate next</button></div>`).join("")}` : ""}
      </div>
    </div>

    <div class="two">
      <div class="card">
        <div class="card-head"><div><h3>Who owes you, and for how long</h3><p class="card-sub" style="margin:0">Outstanding money by age — older means chase harder</p></div></div>
        ${aging.total ? `
        <div class="aging-bar" role="img" aria-label="Aging breakdown">${agingRows.map(([, b, col]) => b.amount ? `<i style="width:${b.amount / aging.total * 100}%;background:${col}" title="${inr(b.amount)}"></i>` : "").join("")}</div>
        <div class="aging-rows">
          ${agingRows.map(([label, b, col]) => `<div class="aging-row"><span class="dot" style="background:${col}"></span><span>${label}</span><span class="cnt">${b.count} invoice${b.count === 1 ? "" : "s"}</span><span class="amt">${inr0(b.amount)}</span></div>`).join("")}
          <div class="aging-row aging-total"><span></span><span>Total outstanding</span><span class="cnt">${aging.count} invoices</span><span class="amt">${inr0(aging.total)}</span></div>
        </div>
        ${(() => { const top = [...outstandingList].sort((a, b) => balanceOf(b) - balanceOf(a))[0];
          return top ? `<div class="insight" style="margin-top:16px">${icon("bulb")}<p>Biggest single balance: <strong>${esc(clientOf(top).name)}</strong> owes <strong>${inr0(balanceOf(top))}</strong> on ${esc(top.number)} (due ${fmtDate(top.due)}).</p></div>` : ""; })()}` : `<div class="insight">${icon("shield")}<p><strong>Zero outstanding.</strong> Every rupee billed has been collected.</p></div>`}
      </div>
      <div class="card">
        <div class="card-head"><div><h3>Money kept</h3><p class="card-sub" style="margin:0">Collected minus expenses, all time</p></div>
        <button class="mini" data-goto="expenses">Expenses →</button></div>
        <div class="aging-rows" style="margin-top:10px">
          <div class="aging-row"><span class="dot" style="background:#0e7c5c"></span><span>Collected from clients</span><span class="cnt"></span><span class="amt">${inr0(collected)}</span></div>
          <div class="aging-row"><span class="dot" style="background:#b3261e"></span><span>Expenses (${exp.count})</span><span class="cnt">${inr0(exp.monthTotal)} this month</span><span class="amt">− ${inr0(exp.total)}</span></div>
          <div class="aging-row aging-total"><span></span><span>Cash profit kept</span><span class="cnt">${collected ? Math.round(exp.profit / collected * 100) : 0}% margin</span><span class="amt" style="color:${exp.profit >= 0 ? "var(--green-2)" : "var(--red)"}">${inr0(exp.profit)}</span></div>
        </div>
        <div class="insight" style="margin-top:16px">${icon("bulb")}<p>${overdue.length
          ? `<strong>${inr0(overdueAmt)}</strong> is sitting overdue. A firm reminder today usually moves money faster than a discount later.`
          : exp.count
            ? `You keep <strong>${collected ? Math.round(exp.profit / collected * 100) : 0} paise of every rupee</strong> collected after expenses. Track every spend in Expenses to keep this honest.`
            : `Add your business expenses to see real profit here — collected minus what you spend.`}</p></div>
      </div>
    </div>

    <div class="section-head"><h3>Recent invoices</h3><button class="link" data-goto="invoices">View all invoices →</button></div>
    ${invoiceRows([...invs].sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 6))}`;
  bindRowActions($("#view-dashboard"));
  $$("[data-remind]").forEach(b => b.addEventListener("click", () => reminderModal(state.invoices.find(i => i.id === b.dataset.remind))));
  $$("[data-gennext]").forEach(b => b.addEventListener("click", () => { generateNext(state.invoices.find(i => i.id === b.dataset.gennext)); renderDashboard(); }));
  $$("[data-goto]").forEach(b => b.addEventListener("click", () => show(b.dataset.goto)));
}

/* ---------- invoices + global search ---------- */
function invoiceSearchFields(inv) {
  const c = clientOf(inv), t = totals(inv);
  return [inv.number, c.name, c.contact, c.email, STATUS_LABEL[effStatus(inv)],
          inv.placeOfSupply, ...(inv.items || []).map(i => i.desc), t.grand, balanceOf(inv)];
}
function renderInvoices() {
  const q = $("#globalSearch").value.trim();
  const chips = ["all","draft","sent","partial","paid","overdue"];
  $("#statusChips").innerHTML = chips.map(c => {
    const n = c === "all" ? state.invoices.length
      : state.invoices.filter(i => BK.matchesStatus(i, c, state.business.state, today())).length;
    return `<button class="chip ${statusFilter === c ? "active" : ""}" data-chip="${c}">${c === "all" ? "All" : STATUS_LABEL[c]}<span class="chip-n">${n}</span></button>`;
  }).join("");
  $$("[data-chip]").forEach(b => b.addEventListener("click", () => { statusFilter = b.dataset.chip; renderInvoices(); }));
  let list = state.invoices.filter(i =>
    BK.matchesStatus(i, statusFilter, state.business.state, today()) &&
    BK.searchMatches(q, invoiceSearchFields(i)));
  const sort = $("#sortSelect").value;
  list.sort((a, b) => sort === "date-asc" ? (a.date || "").localeCompare(b.date || "")
    : sort === "amount-desc" ? totals(b).grand - totals(a).grand
    : sort === "due-asc" ? (a.due || "9999").localeCompare(b.due || "9999")
    : (b.date || "").localeCompare(a.date || ""));
  $("#invoiceList").innerHTML =
    (q ? `<p class="muted" style="margin:0 0 12px">${list.length} result${list.length === 1 ? "" : "s"} for “${esc(q)}”</p>` : "") +
    invoiceRows(list, q ? "No invoices match that search" : undefined);
  bindRowActions($("#invoiceList"));
}
$("#sortSelect").addEventListener("change", renderInvoices);

function hideSearchResults() { $("#searchResults").classList.add("hidden"); }
function renderSearchResults() {
  const q = $("#globalSearch").value.trim();
  const box = $("#searchResults");
  if (!q) { hideSearchResults(); return; }
  const invHits = state.invoices.filter(i => BK.searchMatches(q, invoiceSearchFields(i))).slice(0, 6);
  const clientHits = state.clients.filter(c => BK.searchMatches(q, [c.name, c.contact, c.email, c.state])).slice(0, 3);
  if (!invHits.length && !clientHits.length) {
    box.innerHTML = `<div class="search-empty">Nothing matches “${esc(q)}”.<br>Try an invoice number, client name or amount like 32500.</div>`;
  } else {
    box.innerHTML =
      invHits.map(i => `<button data-sr-inv="${i.id}">${avatar(clientOf(i).name)}<span class="sr-main"><strong>${esc(i.number)} · ${esc(clientOf(i).name)}</strong><small>${STATUS_LABEL[effStatus(i)]} · due ${fmtDate(i.due)}</small></span><span class="sr-amt">${inr0(totals(i).grand)}</span></button>`).join("") +
      clientHits.map(c => `<button data-sr-client="${c.id}">${avatar(c.name)}<span class="sr-main"><strong>${esc(c.name)}</strong><small>Client · ${esc(c.state || "")}</small></span></button>`).join("");
    $$("[data-sr-inv]", box).forEach(b => b.addEventListener("click", () => { hideSearchResults(); openEditor(b.dataset.srInv); }));
    $$("[data-sr-client]", box).forEach(b => b.addEventListener("click", () => { hideSearchResults(); show("clients"); }));
  }
  box.classList.remove("hidden");
}
$("#globalSearch").addEventListener("input", () => {
  renderSearchResults();
  if (view === "invoices") renderInvoices();
  if (view === "clients") renderClients();
});
$("#globalSearch").addEventListener("focus", renderSearchResults);
$("#globalSearch").addEventListener("keydown", e => {
  if (e.key === "Enter") { hideSearchResults(); show("invoices"); }
  if (e.key === "Escape") hideSearchResults();
});
document.addEventListener("click", e => { if (!e.target.closest(".search-wrap")) hideSearchResults(); });

/* ---------- clients ---------- */
function renderClients() {
  const q = $("#globalSearch").value.trim();
  const list = state.clients.filter(c => BK.searchMatches(q, [c.name, c.contact, c.email, c.state]));
  const topColors = ["#0e7c5c", "#f0bc4a", "#175cd3", "#b3261e", "#5b3ea8", "#0b6b6b"];
  $("#clientList").innerHTML = list.length ? list.map(c => {
    const invs = state.invoices.filter(i => i.clientId === c.id);
    const live = invs.filter(i => i.status !== "draft");
    const owed = live.reduce((s, i) => s + Math.max(balanceOf(i), 0), 0);
    const billedC = live.reduce((s, i) => s + totals(i).grand, 0);
    const ci = [...c.name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 6;
    return `<div class="card client-card">
      <div class="client-top" style="background:${topColors[ci]}"></div>
      <div class="client-body">
      <div class="client-head"><span class="avatar av-${ci}">${initialOf(c.name)}</span>
        <div><h3>${esc(c.name)}</h3>${c.contact ? `<p>${esc(c.contact)}</p>` : `<p>${esc(c.state || "")}</p>`}</div></div>
      ${c.email ? `<p>${esc(c.email)}</p>` : ""}
      <p>${esc(c.address || "")}${c.state && c.address ? " · " + esc(c.state) : ""}</p>
      ${c.gstin ? `<p>GSTIN: ${esc(c.gstin)}</p>` : ""}
      <div class="client-nums"><div><strong>${invs.length}</strong><span>invoices</span></div><div><strong>${inr0(billedC)}</strong><span>billed</span></div><div><strong class="${owed ? "owed" : ""}">${inr0(owed)}</strong><span>outstanding</span></div></div>
      <div class="row-actions">
        <button data-client-bill="${c.id}" class="primary-act">New invoice</button>
        <button data-client-statement="${c.id}">Statement</button>
        <button data-client-edit="${c.id}">Edit</button>
        <button data-client-del="${c.id}" class="danger">Delete</button>
      </div></div></div>`;
  }).join("") : `<div class="empty"><div class="empty-mark">${icon("users")}</div><h3>${q ? "No clients match that search" : "No clients yet"}</h3><p>Add your first client to start billing — name and state is enough.</p><button class="primary" id="emptyAddClient">+ Add client</button></div>`;
  const eac = $("#emptyAddClient"); if (eac) eac.addEventListener("click", () => clientModal(null));
  $$("[data-client-bill]").forEach(b => b.addEventListener("click", () => openEditor(null, b.dataset.clientBill)));
  $$("[data-client-statement]").forEach(b => b.addEventListener("click", () => statementModal(b.dataset.clientStatement)));
  $$("[data-client-edit]").forEach(b => b.addEventListener("click", () => clientModal(b.dataset.clientEdit)));
  $$("[data-client-del]").forEach(b => b.addEventListener("click", () => {
    const c = state.clients.find(x => x.id === b.dataset.clientDel);
    if (confirm("Delete client " + c.name + "? Their invoices stay, marked as deleted client.")) {
      state.clients = state.clients.filter(x => x.id !== c.id); save(); renderClients(); refreshChrome(); toast("Client deleted");
    }
  }));
}
$("#addClientBtn").addEventListener("click", () => clientModal(null));
$("#importClientsBtn").addEventListener("click", () => importModal("clients"));

/* Client statement — printable account summary. */
function statementModal(clientId) {
  const c = state.clients.find(x => x.id === clientId); if (!c) return;
  const invs = state.invoices.filter(i => i.clientId === c.id && i.status !== "draft")
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const billedC = invs.reduce((s, i) => s + totals(i).grand, 0);
  const receivedC = invs.reduce((s, i) => s + Math.min(receivedOf(i), totals(i).grand), 0);
  const owed = invs.reduce((s, i) => s + Math.max(balanceOf(i), 0), 0);
  $("#modalCard").innerHTML = `
    <h3 class="no-print">Statement — ${esc(c.name)}</h3>
    <div class="statement-sheet">
      <div class="tax-label" style="color:var(--green);font-weight:820;letter-spacing:.13em;font-size:11.5px;text-transform:uppercase">Account statement</div>
      <h3 style="font-size:22px;margin:4px 0 2px">${esc(state.business.name)}</h3>
      <p class="muted" style="margin:0">For <strong style="color:var(--ink)">${esc(c.name)}</strong>${c.address ? " · " + esc(c.address) : ""} · as of ${fmtDate(today())}</p>
      ${invs.length ? `<table><thead><tr><th>Invoice</th><th>Date</th><th class="right">Total</th><th class="right">Received</th><th class="right">Balance</th><th>Status</th></tr></thead>
      <tbody>${invs.map(i => `<tr><td><strong>${esc(i.number)}</strong></td><td>${fmtDate(i.date)}</td>
        <td class="right">${inr(totals(i).grand)}</td><td class="right">${inr(Math.min(receivedOf(i), totals(i).grand))}</td>
        <td class="right"><strong>${inr(Math.max(balanceOf(i), 0))}</strong></td><td>${badge(i)}</td></tr>`).join("")}
      <tr><td colspan="2"><strong>Totals</strong></td><td class="right"><strong>${inr(billedC)}</strong></td>
        <td class="right"><strong>${inr(receivedC)}</strong></td><td class="right"><strong>${inr(owed)}</strong></td><td></td></tr>
      </tbody></table>` : `<p class="muted" style="margin-top:14px">No sent invoices for this client yet.</p>`}
      <p style="margin:16px 0 0"><strong>Balance payable: ${inr(owed)}</strong>${owed && state.business.upi ? `<br><span class="muted">Pay via UPI: ${esc(state.business.upi)}</span>` : ""}</p>
      ${owed > 0 && state.business.upi ? `<div class="pay" style="display:flex;gap:16px;align-items:center;margin-top:14px"><div class="pay-qr">${window.BKQR.svg(BK.upiLink(state.business, { number: "statement" }, owed), { label: "UPI QR code to pay " + inr(owed) })}<span>Scan to pay<br><strong>${inr(owed)}</strong></span></div><div><strong>Pay the balance via UPI</strong><br><span class="upi-id">${esc(state.business.upi)}</span><br><small>Scan with any UPI app — the amount is filled in for you.</small></div></div>` : ""}
    </div>
    <div class="modal-actions">
      <button type="button" class="ghost" id="stmtCopy">Copy summary</button>
      <button type="button" class="ghost" id="cancelModal">Close</button>
      <button type="button" class="primary" id="stmtPrint">Print statement</button>
    </div>`;
  $("#modal").classList.remove("hidden");
  $("#cancelModal").addEventListener("click", closeModal);
  $("#stmtCopy").addEventListener("click", () => copyText(
    `Statement from ${state.business.name} for ${c.name} (as of ${fmtDate(today())})\nBilled: ${inr(billedC)} · Received: ${inr(receivedC)} · Balance payable: ${inr(owed)}${state.business.upi && owed ? `\nPay via UPI: ${state.business.upi}` : ""}`,
    "Statement summary copied"));
  $("#stmtPrint").addEventListener("click", () => {
    document.body.classList.add("print-statement");
    window.print();
    setTimeout(() => document.body.classList.remove("print-statement"), 400);
  });
}

function closeModal() { $("#modal").classList.add("hidden"); document.body.classList.remove("print-statement"); }
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
function clientModal(id) {
  const c = state.clients.find(x => x.id === id) || { name:"", contact:"", email:"", phone:"", address:"", gstin:"", state: state.business.state || "Gujarat" };
  $("#modalCard").innerHTML = `<form id="clientForm"><h3>${id ? "Edit" : "Add"} client</h3>
    <label>Business / client name *<input name="name" required value="${esc(c.name)}"></label>
    <div class="form-row"><label>Contact person<input name="contact" value="${esc(c.contact)}"></label>
    <label>Email<input name="email" type="email" value="${esc(c.email)}"></label></div>
    <div class="form-row"><label>WhatsApp number (optional)<input name="phone" placeholder="91…" value="${esc(c.phone)}"></label>
    <label>GSTIN (optional)<input name="gstin" value="${esc(c.gstin)}"></label></div>
    <label>Address<input name="address" value="${esc(c.address)}"></label>
    <label>State (place of supply)<select name="state">${STATES.map(s => `<option ${s === c.state ? "selected" : ""}>${s}</option>`).join("")}</select></label>
    <div class="modal-actions"><button type="button" class="ghost" id="cancelModal">Cancel</button><button class="primary">Save client</button></div></form>`;
  $("#modal").classList.remove("hidden");
  $("#cancelModal").addEventListener("click", closeModal);
  $("#clientForm").addEventListener("submit", e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (id) Object.assign(c, data); else state.clients.push({ id: uid(), ...data });
    save(); closeModal(); toast("Client saved"); refreshChrome();
    if (view === "clients") renderClients();
    if (view === "editor") renderEditorForm();
  });
}

/* ---------- payment reminder + email copy ---------- */
function reminderModal(inv) {
  if (!inv) return;
  const c = clientOf(inv);
  const build = tone => BK.reminderText({
    tone, clientName: c.name, contactName: c.contact, invoiceNumber: inv.number,
    balancePaise: Math.max(balanceOf(inv), 0), receivedPaise: receivedOf(inv),
    dueLabel: inv.due ? fmtDate(inv.due) : "", upi: upiLink(inv),
    businessName: state.business.name
  });
  $("#modalCard").innerHTML = `<form id="reminderForm"><h3>Payment reminder — ${esc(inv.number)}</h3>
    <p class="muted" style="margin:0">${esc(c.name)} · balance due <strong>${inr(Math.max(balanceOf(inv), 0))}</strong> · due ${fmtDate(inv.due)}</p>
    <label>Tone<select id="r-tone"><option value="gentle">Gentle — friendly nudge</option><option value="firm">Firm — overdue follow-up</option></select></label>
    <label>Message<textarea id="r-text" rows="8" readonly></textarea></label>
    <p class="muted" style="margin:0;font-size:13px">${c.phone ? "WhatsApp will open a chat with this client's saved number." : "No WhatsApp number saved for this client — WhatsApp will open the share picker, or just copy the message."}</p>
    <div class="modal-actions">
      <button type="button" class="ghost" id="cancelModal">Close</button>
      <button type="button" class="ghost" id="r-copy">Copy message</button>
      <button type="button" class="primary" id="r-wa">Send on WhatsApp</button>
    </div></form>`;
  $("#modal").classList.remove("hidden");
  const textEl = $("#r-text");
  textEl.value = build("gentle");
  $("#r-tone").addEventListener("change", e => { textEl.value = build(e.target.value); });
  $("#cancelModal").addEventListener("click", closeModal);
  $("#r-copy").addEventListener("click", () => copyText(textEl.value, "Reminder copied — paste it anywhere"));
  $("#r-wa").addEventListener("click", () => window.open(BK.whatsappUrl(c.phone, textEl.value), "_blank", "noopener"));
}
function emailModal(inv) {
  if (!inv) return;
  const c = clientOf(inv);
  const { subject, body } = BK.invoiceEmailText({
    clientName: c.name, contactName: c.contact, invoiceNumber: inv.number,
    totalPaise: totals(inv).grand, receivedPaise: receivedOf(inv),
    balancePaise: Math.max(balanceOf(inv), 0),
    dueLabel: inv.due ? fmtDate(inv.due) : "", upi: upiLink(inv),
    businessName: state.business.name
  });
  $("#modalCard").innerHTML = `<form id="emailForm"><h3>Email this invoice</h3>
    <p class="muted" style="margin:0">Print / Save PDF first, attach it, then paste this ready-made email${c.email ? ` to <strong>${esc(c.email)}</strong>` : ""}.</p>
    <label>Subject<input id="e-subject" readonly value="${esc(subject)}"></label>
    <label>Body<textarea id="e-body" rows="11" readonly>${esc(body)}</textarea></label>
    <div class="modal-actions">
      <button type="button" class="ghost" id="cancelModal">Close</button>
      <button type="button" class="ghost" id="e-copy">Copy subject + body</button>
      ${c.email ? `<button type="button" class="primary" id="e-open">Open in mail app</button>` : ""}
    </div></form>`;
  $("#modal").classList.remove("hidden");
  $("#cancelModal").addEventListener("click", closeModal);
  $("#e-copy").addEventListener("click", () => copyText(subject + "\n\n" + body, "Email copied — paste it into your mail app"));
  const open = $("#e-open");
  if (open) open.addEventListener("click", () =>
    window.open(`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, "_self"));
}

/* ---------- expenses ---------- */
function renderExpenses() {
  const live = state.invoices.filter(i => i.status !== "draft");
  const collected = live.reduce((s, i) => s + Math.min(receivedOf(i), totals(i).grand), 0);
  const exp = BK.expenseSummary(state.expenses, collected, today().slice(0, 7));
  const list = [...state.expenses].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const catEntries = Object.entries(exp.byCategory).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(...catEntries.map(([, v]) => v), 1);
  $("#view-expenses").innerHTML = `
    <div class="stats" style="grid-template-columns:repeat(3,1fr)">
      <div class="stat"><div class="stat-top"><small>Spent this month</small><span class="icon-chip chip-red">${icon("wallet")}</span></div>
        <strong>${inr0(exp.monthTotal)}</strong><div class="stat-sub"><span>${state.expenses.filter(e => (e.date || "").startsWith(today().slice(0, 7))).length} entries this month</span></div></div>
      <div class="stat"><div class="stat-top"><small>Total expenses</small><span class="icon-chip chip-gold">${icon("chart")}</span></div>
        <strong>${inr0(exp.total)}</strong><div class="stat-sub"><span>${exp.count} entries, all time</span></div></div>
      <div class="stat"><div class="stat-top"><small>Cash profit kept</small><span class="icon-chip chip-green">${icon("collected")}</span></div>
        <strong style="color:${exp.profit >= 0 ? "var(--green-2)" : "var(--red)"}">${inr0(exp.profit)}</strong>
        <div class="stat-sub"><span>${inr0(collected)} collected − ${inr0(exp.total)} spent</span></div></div>
    </div>
    <div class="card" style="margin-bottom:14px">
      <h3>Add an expense</h3><p class="card-sub">Software, hosting, contractor help — if the business paid for it, log it. Profit stays honest.</p>
      <form id="expenseForm" class="expense-form">
        <label>Date<input id="x-date" type="date" value="${today()}"></label>
        <label>What was it for?<input id="x-note" placeholder="e.g. Figma + AI tools, monthly"></label>
        <label>Category<select id="x-cat">${EXPENSE_CATS.map(c => `<option>${c}</option>`).join("")}</select></label>
        <label>Amount ₹<input id="x-amount" type="number" min="0" step="any" placeholder="0"></label>
        <button class="primary" type="submit">+ Add expense</button>
      </form>
    </div>
    <div class="two">
      <div class="card table-card" style="padding-top:14px">
        <div class="card-head" style="padding:0 4px"><h3>All expenses</h3><button class="mini" id="x-csv">Export CSV</button></div>
        ${list.length ? `<table><thead><tr><th>Date</th><th>Note</th><th>Category</th><th class="right">Amount</th><th></th></tr></thead>
        <tbody>${list.map(e => `<tr><td class="nowrap">${fmtDate(e.date)}</td><td>${esc(e.note || "—")}</td>
          <td><span class="cat-chip">${esc(e.category || "Other")}</span></td>
          <td class="right"><strong>${inr(e.amount)}</strong></td>
          <td><div class="row-actions"><button data-exp-del="${e.id}" class="danger">Delete</button></div></td></tr>`).join("")}
        </tbody></table>` : `<div class="empty" style="border:0;padding:30px"><div class="empty-mark">${icon("wallet")}</div><h3>No expenses yet</h3><p>Log your first spend above and watch real profit appear on the dashboard.</p></div>`}
      </div>
      <div class="card">
        <h3>Where the money goes</h3><p class="card-sub">By category, all time</p>
        ${catEntries.length ? `<div class="cat-bars">${catEntries.map(([cat, amt]) => `
          <div class="cat-row"><span>${esc(cat)}</span><span class="bar-track"><i style="width:${amt / maxCat * 100}%"></i></span><span class="amt">${inr0(amt)}</span></div>`).join("")}</div>`
        : `<p class="muted">Categories will appear here once you log expenses.</p>`}
        <div class="insight" style="margin-top:18px">${icon("bulb")}<p>Expenses are included in your <strong>JSON backup</strong> automatically. Export the CSV at year-end for your CA.</p></div>
      </div>
    </div>`;
  $("#expenseForm").addEventListener("submit", e => {
    e.preventDefault();
    const amt = paise($("#x-amount").value);
    if (amt <= 0) { toast("Enter the expense amount"); return; }
    state.expenses.unshift({ id: uid(), date: $("#x-date").value || today(), category: $("#x-cat").value, amount: amt, note: $("#x-note").value.trim() });
    save(); toast("Expense added — profit updated"); renderExpenses();
  });
  $$("[data-exp-del]").forEach(b => b.addEventListener("click", () => {
    state.expenses = state.expenses.filter(x => x.id !== b.dataset.expDel);
    save(); toast("Expense deleted"); renderExpenses();
  }));
  $("#x-csv").addEventListener("click", exportExpensesCsv);
}
function exportExpensesCsv() {
  const rows = [["Date", "Category", "Note", "Amount"]];
  [...state.expenses].sort((a, b) => (a.date || "").localeCompare(b.date || ""))
    .forEach(e => rows.push([e.date, e.category || "Other", e.note || "", (e.amount / 100).toFixed(2)]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  download("billkhaata-expenses-" + today() + ".csv", csv, "text/csv");
  toast("Expenses CSV exported");
}

/* ---------- editor ---------- */
function openEditor(id, clientId) {
  editingId = id;
  if (id) draft = JSON.parse(JSON.stringify(state.invoices.find(i => i.id === id)));
  else draft = { id: uid(), number: state.business.prefix + state.seq, clientId: clientId || (state.clients[0] || {}).id || "", date: today(), due: BK.addDays(today(), 14), placeOfSupply: "", status: "draft", discountPct: 0, notes: "", payments: [], amountReceived: 0, recurring: false, items: [{ desc:"", sac:"998314", qty:1, rate:0, gst:18 }] };
  if (!Array.isArray(draft.payments)) draft.payments = [];
  if (!draft.theme) draft.theme = state.business.theme || "classic";
  const c = state.clients.find(x => x.id === draft.clientId);
  if (!draft.placeOfSupply) draft.placeOfSupply = (c && c.state) || state.business.state || "Gujarat";
  show("editor"); renderEditorForm();
}
$("#newInvoiceBtn").addEventListener("click", () => openEditor(null));
$("#mobileNewBtn").addEventListener("click", () => openEditor(null));

function renderEditorForm() {
  const f = $("#invoiceForm");
  f.innerHTML = `
    <div class="form-section"><h4><span class="step">1</span> Who &amp; when</h4>
      <div class="form-grid">
        <div class="form-row">
          <label>Client<select id="f-client">${state.clients.map(c => `<option value="${c.id}" ${c.id === draft.clientId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
          <label>&nbsp;<button type="button" class="ghost" id="f-addclient">+ New client</button></label>
        </div>
        <div class="form-row">
          <label>Invoice number<input id="f-number" value="${esc(draft.number)}"></label>
          <label>Status<select id="f-status">${["draft","sent","paid"].map(s => `<option ${s === draft.status ? "selected" : ""}>${s}</option>`).join("")}</select></label>
        </div>
        <div class="form-row">
          <label>Invoice date<input id="f-date" type="date" value="${draft.date}"></label>
          <label>Due date<input id="f-due" type="date" value="${draft.due}"></label>
        </div>
        <label>Place of supply<select id="f-place">${STATES.map(s => `<option ${s === draft.placeOfSupply ? "selected" : ""}>${s}</option>`).join("")}</select></label>
        <label class="check-row"><input type="checkbox" id="f-recurring" ${draft.recurring ? "checked" : ""}>
          <span><strong>Recurring monthly</strong><small>Retainer / subscription billing — generate next month's invoice in one click.</small></span></label>
      </div>
    </div>
    <div class="form-section"><h4><span class="step">2</span> Items &amp; GST</h4>
      <div class="form-grid">
        <div>
          <div class="items-head"><strong style="font-size:14.5px">Line items</strong><button type="button" class="ghost" id="f-additem">+ Add item</button></div>
          <div class="item-row item-head"><span>Description</span><span>HSN/SAC</span><span>Qty</span><span>Rate ₹</span><span>GST %</span><span></span></div>
          <div id="f-items"></div>
        </div>
        <div class="form-row">
          <label>Discount %<input id="f-discount" type="number" min="0" max="100" step="0.5" value="${draft.discountPct}"></label>
          <label>Notes<input id="f-notes" value="${esc(draft.notes)}" placeholder="Optional note on invoice"></label>
        </div>
      </div>
    </div>
    <div class="form-section"><h4><span class="step">3</span> Payments received</h4>
      <div class="form-grid">
        <div class="payments-box">
          <div class="items-head"><strong style="font-size:14.5px">Advances &amp; part-payments</strong><span class="muted" id="f-pay-summary" style="font-size:13.5px"></span></div>
          <div id="f-payments"></div>
          <div class="pay-add">
            <input id="p-date" type="date" value="${today()}" aria-label="Payment date">
            <input id="p-amount" type="number" min="0" step="any" placeholder="Amount ₹" aria-label="Payment amount in rupees">
            <input id="p-note" placeholder="Note (UPI / bank / cash)" aria-label="Payment note">
            <button type="button" class="ghost" id="p-add">+ Record</button>
          </div>
        </div>
        <div class="totals" id="f-totals" style="margin-top:0"></div>
      </div>
    </div>
    <div class="form-actions">
      <button type="button" class="ghost" id="f-back">← All invoices</button>
      ${draft.recurring ? `<button type="button" class="ghost" id="f-gennext">↻ Generate next month</button>` : ""}
      <button type="submit" class="primary">Save invoice (Ctrl+S)</button>
    </div>`;
  renderThemePicker();
  renderItemRows(); renderPaymentRows(); updatePreview();
  const sync = () => {
    draft.clientId = $("#f-client").value; draft.number = $("#f-number").value;
    draft.status = $("#f-status").value; draft.date = $("#f-date").value; draft.due = $("#f-due").value;
    draft.placeOfSupply = $("#f-place").value; draft.discountPct = Number($("#f-discount").value) || 0;
    draft.notes = $("#f-notes").value; draft.recurring = $("#f-recurring").checked;
    updatePreview();
  };
  f.oninput = sync; f.onchange = sync;
  $("#f-recurring").addEventListener("change", () => { sync(); renderEditorForm(); });
  $("#f-client").addEventListener("change", () => { const c = state.clients.find(x => x.id === draft.clientId); if (c && c.state) { draft.placeOfSupply = c.state; $("#f-place").value = c.state; updatePreview(); } });
  $("#f-addclient").addEventListener("click", () => clientModal(null));
  $("#f-additem").addEventListener("click", () => { draft.items.push({ desc:"", sac:"998314", qty:1, rate:0, gst:18 }); renderItemRows(); updatePreview(); });
  $("#f-back").addEventListener("click", () => show("invoices"));
  const genBtn = $("#f-gennext");
  if (genBtn) genBtn.addEventListener("click", () => { saveDraft(true); const saved = state.invoices.find(i => i.id === draft.id); if (saved) { generateNext(saved); show("invoices"); } });
  $("#p-add").addEventListener("click", () => {
    const amt = paise($("#p-amount").value);
    if (amt <= 0) { toast("Enter the amount received"); return; }
    draft.payments.push({ id: uid(), date: $("#p-date").value || today(), amount: amt, note: $("#p-note").value.trim() });
    draft.amountReceived = receivedOf(draft);
    if (balanceOf(draft) <= 0 && draft.status !== "draft") { draft.status = "paid"; $("#f-status").value = "paid"; }
    else if (draft.status === "draft" && receivedOf(draft) > 0) { draft.status = "sent"; $("#f-status").value = "sent"; }
    renderPaymentRows(); updatePreview();
    toast("Payment recorded — " + inr(Math.max(balanceOf(draft), 0)) + " balance due");
  });
  f.onsubmit = e => { e.preventDefault(); saveDraft(); };
}
function renderThemePicker() {
  const box = $("#themePicker"); if (!box || !draft) return;
  box.innerHTML = `<span class="theme-label">Invoice theme</span>` + THEMES.map(([key, label, color]) =>
    `<button type="button" class="theme-swatch ${draft.theme === key ? "active" : ""}" data-theme="${key}" title="${label}" aria-label="${label} theme"><i style="background:${color}"></i>${label}</button>`).join("");
  $$("[data-theme]", box).forEach(b => b.addEventListener("click", () => {
    draft.theme = b.dataset.theme; renderThemePicker(); updatePreview();
  }));
}
function renderPaymentRows() {
  const box = $("#f-payments"); if (!box) return;
  const rec = receivedOf(draft), bal = balanceOf(draft);
  $("#f-pay-summary").textContent = rec > 0
    ? `${inr(rec)} received · ${inr(Math.max(bal, 0))} balance due`
    : "Nothing received yet";
  box.innerHTML = draft.payments.length ? draft.payments.map(p => `
    <div class="pay-row"><span>${fmtDate(p.date)}</span><strong>${inr(p.amount)}</strong>
    <span class="muted">${esc(p.note || "")}</span>
    <button type="button" class="del" data-pay-del="${p.id}" title="Remove payment">✕</button></div>`).join("")
    : `<p class="muted" style="margin:4px 0 8px;font-size:13.5px">${rec > 0 ? "Marked paid in full. Record individual payments here if you want a dated trail." : "Advance or part-payment? Record it here — the invoice shows the balance due and the UPI link asks only for the rest."}</p>`;
  $$("[data-pay-del]", box).forEach(b => b.addEventListener("click", () => {
    draft.payments = draft.payments.filter(p => p.id !== b.dataset.payDel);
    draft.amountReceived = receivedOf(draft);
    if (draft.status === "paid" && balanceOf(draft) > 0) { draft.status = "sent"; const s = $("#f-status"); if (s) s.value = "sent"; }
    renderPaymentRows(); updatePreview();
  }));
}
function renderItemRows() {
  $("#f-items").innerHTML = draft.items.map((it, i) => `<div class="item-row">
    <input data-i="${i}" data-k="desc" placeholder="Service / product" value="${esc(it.desc)}">
    <input data-i="${i}" data-k="sac" value="${esc(it.sac)}">
    <input data-i="${i}" data-k="qty" type="number" min="0" step="any" value="${it.qty}">
    <input data-i="${i}" data-k="rate" type="number" min="0" step="any" value="${it.rate}">
    <select data-i="${i}" data-k="gst" class="gst-select">${[0,5,12,18,28].map(g => `<option value="${g}" ${Number(it.gst) === g ? "selected" : ""}>${g}%</option>`).join("")}</select>
    <button type="button" class="del" data-del="${i}" title="Remove item">✕</button></div>`).join("");
  $$("#f-items [data-k]").forEach(el => el.addEventListener("input", () => {
    const it = draft.items[Number(el.dataset.i)];
    it[el.dataset.k] = ["qty","rate","gst"].includes(el.dataset.k) ? Number(el.value) || 0 : el.value;
    updatePreview();
  }));
  $$("#f-items [data-del]").forEach(b => b.addEventListener("click", () => {
    if (draft.items.length > 1) draft.items.splice(Number(b.dataset.del), 1);
    renderItemRows(); updatePreview();
  }));
}
function saveDraft(stay) {
  if (!draft.clientId) { toast("Add a client first"); return; }
  draft.amountReceived = receivedOf(draft);
  if (!draft.theme) draft.theme = state.business.theme || "classic";
  if (draft.status !== "draft" && totals(draft).grand > 0 && balanceOf(draft) <= 0) draft.status = "paid";
  const idx = state.invoices.findIndex(i => i.id === draft.id);
  if (idx >= 0) state.invoices[idx] = JSON.parse(JSON.stringify(draft));
  else { state.invoices.unshift(JSON.parse(JSON.stringify(draft))); state.seq++; }
  save(); refreshChrome(); toast("Saved " + draft.number);
  if (!stay) show("invoices");
}
function updatePreview() {
  if (!draft) return;
  const t = totals(draft), b = state.business, c = clientOf(draft);
  const rec = receivedOf(draft), bal = balanceOf(draft);
  const partial = rec > 0 && bal > 0;
  const paidOff = rec > 0 && bal <= 0 && t.grand > 0;
  $("#f-totals").innerHTML = `
    <div><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
    ${t.discount ? `<div><span>Discount</span><span>− ${inr(t.discount)}</span></div>` : ""}
    ${t.intra ? `<div><span>CGST + SGST</span><span>${inr(t.tax)}</span></div>` : `<div><span>IGST</span><span>${inr(t.tax)}</span></div>`}
    ${t.roundOff ? `<div><span>Round off</span><span>${inr(t.roundOff)}</span></div>` : ""}
    <div class="grand"><span>Total</span><span>${inr(t.grand)}</span></div>
    ${rec > 0 ? `<div><span>Amount received</span><span>− ${inr(rec)}</span></div>
    <div class="grand balance"><span>Balance due</span><span>${inr(Math.max(bal, 0))}</span></div>` : ""}`;
  $("#invoicePreview").className = "sheet theme-" + (draft.theme || b.theme || "classic");
  const qrSvg = (b.upi && bal > 0 && !paidOff)
    ? window.BKQR.svg(upiLink(draft), { label: "UPI QR code to pay " + inr(bal) }) : "";
  $("#invoicePreview").innerHTML = `
    <div class="sheet-band"></div>
    <div class="sheet-inner">
    <div class="inv-head">
      <div class="biz-line"><span class="biz-mark">${initialOf(b.name)}</span>
        <div><div class="tax-label">Tax Invoice</div><h2>${esc(b.name)}</h2>
        <div class="inv-from">${esc(b.address)}${b.email ? "<br>" + esc(b.email) : ""}${b.gstin ? "<br>GSTIN: " + esc(b.gstin) : ""}</div></div></div>
      <div class="inv-meta-box"><span class="inv-no">${esc(draft.number)}</span><br>
        <span class="meta-k">Issued</span> ${fmtDate(draft.date)}<br>
        <span class="meta-k">Due</span> ${fmtDate(draft.due)}<br>
        ${paidOff ? `<span class="paid-stamp">Paid</span>` : badge(draft)}</div>
    </div>
    <div class="meta">
      <div><span class="meta-label">Billed to</span><strong>${esc(c.name)}</strong>${c.contact ? "<br>" + esc(c.contact) : ""}${c.address ? "<br>" + esc(c.address) : ""}${c.email ? "<br>" + esc(c.email) : ""}${c.gstin ? "<br>GSTIN: " + esc(c.gstin) : ""}</div>
      <div class="right"><span class="meta-label">Place of supply</span>${esc(draft.placeOfSupply)}<br><span class="muted">${t.intra ? "Intra-state · CGST + SGST" : "Inter-state · IGST"}</span></div>
    </div>
    <table><thead><tr><th>Description</th><th>HSN/SAC</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">GST</th><th class="right">Amount</th></tr></thead>
    <tbody>${t.lines.map(l => `<tr><td><strong style="font-weight:620">${esc(l.desc) || "—"}</strong></td><td>${esc(l.sac)}</td><td class="right">${l.qty}</td><td class="right">${inr(paise(l.rate))}</td><td class="right">${l.gst}%</td><td class="right"><strong>${inr(l.base)}</strong></td></tr>`).join("")}</tbody></table>
    <div class="sheet-totals totals">
      <div><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
      ${t.discount ? `<div><span>Discount (${draft.discountPct}%)</span><span>− ${inr(t.discount)}</span></div>` : ""}
      ${t.intra ? `<div><span>CGST</span><span>${inr(t.cgst)}</span></div><div><span>SGST</span><span>${inr(t.sgst)}</span></div>` : `<div><span>IGST</span><span>${inr(t.igst)}</span></div>`}
      ${t.roundOff ? `<div><span>Round off</span><span>${inr(t.roundOff)}</span></div>` : ""}
      <div class="grand"><span>${partial ? "Invoice total" : "Total due"}</span><span>${inr(t.grand)}</span></div>
      ${partial ? `<div style="margin-top:8px"><span>Amount received</span><span>− ${inr(rec)}</span></div>
      <div class="grand balance"><span>Balance due</span><span>${inr(bal)}</span></div>` : ""}
      ${paidOff ? `<div style="margin-top:8px"><span>Amount received</span><span>${inr(rec)}</span></div>
      <div class="grand balance" style="background:var(--paid-bg);color:var(--green-2)"><span>Balance due</span><span>${inr(0)}</span></div>` : ""}
    </div>
    <p class="words"><strong>Amount in words:</strong> ${amountInWords((partial ? bal : t.grand) / 100)}${partial ? " (balance due)" : ""}</p>
    ${draft.notes ? `<p>${esc(draft.notes)}</p>` : ""}
    ${(b.upi || b.bank) && !paidOff ? `<div class="pay">
      ${qrSvg ? `<div class="pay-qr">${qrSvg}<span>Scan to pay<br><strong>${inr(Math.max(bal, 0))}</strong></span></div>` : ""}
      <div>
      <strong>Pay ${partial ? "the balance " : ""}via UPI${b.bank ? " / bank" : ""}</strong>
      ${b.upi ? `<br><span class="upi-id">${esc(b.upi)}</span><br><small>${qrSvg ? "Scan the QR with any UPI app — amount and invoice number are filled in. Or pay to this ID" : "Open any UPI app, pay to this ID"}, and mention ${esc(draft.number)} in the note.</small>` : ""}
      ${b.bank ? `<br>${esc(b.bank)}` : ""}</div></div>` : ""}
    <p class="muted" style="margin-top:18px">${esc(b.terms)}</p>
    <p class="signoff">For ${esc(b.name)}<br><span class="sig-line"><span class="muted">Authorised signatory</span></span></p>
    </div>`;
}
$("#printBtn").addEventListener("click", () => window.print());
$("#copyUpiBtn").addEventListener("click", () => {
  const link = draft && upiLink(draft);
  if (!link) { toast("Add your UPI ID in Business settings first"); return; }
  copyText(link, "UPI pay link copied (balance due)");
});
$("#whatsappBtn").addEventListener("click", () => {
  if (!draft) return;
  const c = clientOf(draft), bal = balanceOf(draft), rec = receivedOf(draft);
  const amtLine = rec > 0 && bal > 0
    ? `sharing invoice ${draft.number}. Total ${inr(totals(draft).grand)}, received ${inr(rec)}, balance due ${inr(bal)} (due ${fmtDate(draft.due)}).`
    : `sharing invoice ${draft.number} for ${inr(totals(draft).grand)} (due ${fmtDate(draft.due)}).`;
  const text = `Hello ${c.contact || c.name}, ${amtLine}${upiLink(draft) ? "\nPay via UPI: " + upiLink(draft) : ""}\nThank you! — ${state.business.name}`;
  window.open(BK.whatsappUrl(c.phone, text), "_blank", "noopener");
});
$("#reminderBtn").addEventListener("click", () => { if (draft) reminderModal(draft); });
$("#emailBtn").addEventListener("click", () => { if (draft) emailModal(draft); });

/* ---------- settings / data ---------- */
function renderSettings() {
  const b = state.business;
  $("#view-settings").innerHTML = `<div class="settings-grid">
    <form class="card" id="bizForm"><h3>Your business</h3>
      <p class="card-sub">These details appear on every invoice you send. Sample details? Replace them with yours.</p>
      <label>Business name<input name="name" value="${esc(b.name)}"></label>
      <label>Address<input name="address" value="${esc(b.address)}"></label>
      <div class="form-row"><label>GSTIN (optional)<input name="gstin" value="${esc(b.gstin)}"></label>
      <label>State<select name="state">${STATES.map(s => `<option ${s === b.state ? "selected" : ""}>${s}</option>`).join("")}</select></label></div>
      <div class="form-row"><label>Email<input name="email" type="email" value="${esc(b.email)}"></label>
      <label>Invoice prefix<input name="prefix" value="${esc(b.prefix)}"></label></div>
      <label>UPI ID (for pay link + QR on invoice)<input name="upi" placeholder="yourname@okbank" value="${esc(b.upi)}"></label>
      <label>Default invoice theme<select name="theme">${THEMES.map(([k, label]) => `<option value="${k}" ${k === (b.theme || "classic") ? "selected" : ""}>${label}</option>`).join("")}</select></label>
      <label>Bank details (shown on invoice)<textarea name="bank" rows="2">${esc(b.bank)}</textarea></label>
      <label>Default terms<textarea name="terms" rows="2">${esc(b.terms)}</textarea></label>
      <button class="primary" style="justify-self:start">Save settings</button>
    </form>
    <div>
    <div class="card" style="margin-bottom:14px"><h3>Your businesses</h3>
      <p class="card-sub">Run more than one business? Each has its own letterhead, GSTIN, UPI ID, clients, invoices and expenses — switch any time, no plan upgrade.</p>
      <div class="biz-list">
      ${root.workspaces.map(w => `<div class="biz-row ${w.id === state.id ? "active" : ""}">
        ${avatar(w.business.name)}
        <div class="biz-row-main"><strong>${esc(w.business.name || "Business")}</strong>
        <small>${w.invoices.length} invoices · ${w.clients.length} clients${w.business.gstin ? " · GSTIN saved" : ""}</small></div>
        ${w.id === state.id ? `<span class="badge b-paid">Active</span>` : `<button class="mini" data-biz-switch="${w.id}">Switch</button>`}
        ${root.workspaces.length > 1 ? `<button class="mini danger" data-biz-del="${w.id}">Delete</button>` : ""}
      </div>`).join("")}
      </div>
      <button class="ghost" id="s-addbiz" style="margin-top:12px">+ Add another business</button>
    </div>
    <div class="card"><h3>Your data</h3>
      <p class="card-sub">Stored only in this browser (localStorage)${root.workspaces.length > 1 ? ` across ${root.workspaces.length} businesses` : ""}: ${state.invoices.length} invoices · ${state.clients.length} clients · ${state.expenses.length} expenses in <strong>${esc(b.name)}</strong>. Export a backup regularly — clearing browser data erases it.</p>
      <div class="data-actions">
        <button class="ghost" id="s-backup">⬇ Backup all data (JSON, all businesses)</button>
        <button class="ghost" id="s-import">⬆ Restore from backup (JSON)</button>
        <button class="ghost" id="s-import-clients">⬆ Import clients (CSV)</button>
        <button class="ghost" id="s-import-invoices">⬆ Import invoices (CSV)</button>
        <button class="ghost" id="s-csv">⬇ Export invoices (CSV for CA / Excel)</button>
        <button class="ghost" id="s-gstr">⬇ GSTR-1 style export (CSV for your CA)</button>
        <button class="ghost" id="s-hsn">⬇ HSN/SAC summary (CSV)</button>
        <button class="ghost" id="s-xcsv">⬇ Export expenses (CSV)</button>
      </div>
      <div class="settings-note">
        <strong>How it works</strong>
        <ul>
          <li><strong>Part-payments:</strong> open an invoice, record each amount received — balance, status and UPI link update automatically.</li>
          <li><strong>Reminders &amp; email copy:</strong> one tap writes a polite chase message or a ready-to-send invoice email.</li>
          <li><strong>Recurring:</strong> tick “Recurring monthly” on a retainer, then “Generate next” each month.</li>
          <li><strong>Expenses:</strong> log what the business spends; the dashboard shows cash profit kept.</li>
          <li><strong>Search:</strong> press <strong>/</strong> and type a client, invoice number, status or amount (try 32500).</li>
          <li><strong>UPI QR:</strong> add your UPI ID above and every invoice prints a scannable QR for the exact balance due.</li>
          <li><strong>Themes:</strong> pick Ledger green, Ink minimal or Royal indigo per invoice in the editor.</li>
          <li><strong>Moving from another tool?</strong> Import clients and invoices from CSV; export GSTR-1 style rows for your CA.</li>
        </ul>
      </div>
      <p class="muted" style="margin-top:16px">Shortcuts: <strong>N</strong> new invoice · <strong>/</strong> search · <strong>Ctrl+S</strong> save in editor.</p>
    </div>
    <div class="card danger-zone" style="margin-top:14px"><h3>Danger zone</h3>
      <p class="card-sub">These replace everything in this browser. Back up first if unsure.</p>
      <div class="data-actions">
        <button class="ghost" id="s-sample">Reset to sample data</button>
        <button class="ghost danger" id="s-clear">Erase all data</button>
      </div>
    </div>
    </div></div>`;
  $("#bizForm").addEventListener("submit", e => {
    e.preventDefault(); Object.assign(state.business, Object.fromEntries(new FormData(e.target)));
    save(); refreshChrome(); toast("Settings saved");
  });
  $$("[data-biz-switch]").forEach(btn => btn.addEventListener("click", () => switchBusiness(btn.dataset.bizSwitch)));
  $$("[data-biz-del]").forEach(btn => btn.addEventListener("click", () => deleteBusiness(btn.dataset.bizDel)));
  $("#s-addbiz").addEventListener("click", addBusiness);
  $("#s-import-clients").addEventListener("click", () => importModal("clients"));
  $("#s-import-invoices").addEventListener("click", () => importModal("invoices"));
  $("#s-gstr").addEventListener("click", exportGstr);
  $("#s-hsn").addEventListener("click", exportHsn);
  $("#s-backup").addEventListener("click", backup);
  $("#s-csv").addEventListener("click", exportCsv);
  $("#s-xcsv").addEventListener("click", exportExpensesCsv);
  $("#s-import").addEventListener("click", () => $("#importFile").click());
  $("#s-sample").addEventListener("click", () => { if (confirm("Replace this business's data with sample data?")) { const id = state.id; Object.assign(state, sampleState(), { id }); normaliseState(state); save(); show("dashboard"); toast("Sample data loaded"); } });
  $("#s-clear").addEventListener("click", () => { if (confirm("Erase ALL invoices, clients and expenses of this business from this browser?")) { state.invoices = []; state.clients = []; state.expenses = []; save(); show("dashboard"); toast("Business data erased"); } });
}
function backup() { download("billkhaata-backup-" + today() + ".json", JSON.stringify(root, null, 2)); toast("Backup downloaded (all businesses)"); }
function exportCsv() {
  const rows = [["Invoice","Client","Date","Due","Status","Place of supply","Taxable","GST","Total","Received","Balance due","Recurring"]];
  state.invoices.forEach(i => { const t = totals(i); rows.push([i.number, clientOf(i).name, i.date, i.due, effStatus(i), i.placeOfSupply, (t.taxable/100).toFixed(2), (t.tax/100).toFixed(2), (t.grand/100).toFixed(2), (receivedOf(i)/100).toFixed(2), (Math.max(balanceOf(i),0)/100).toFixed(2), i.recurring ? "monthly" : ""]); });
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  download("billkhaata-invoices-" + today() + ".csv", csv, "text/csv"); toast("CSV exported — share it with your CA");
}
$("#backupBtn").addEventListener("click", backup);
$("#exportCsvBtn").addEventListener("click", exportCsv);
$("#importFile").addEventListener("change", e => {
  const file = e.target.files[0]; if (!file) return;
  file.text().then(text => {
    try {
      const data = JSON.parse(text);
      const ok = (Array.isArray(data.workspaces) && data.workspaces.length && data.workspaces[0].business)
        || (data.business && Array.isArray(data.invoices));
      if (!ok) throw new Error("bad file");
      root = migrateRoot(data);
      state = root.workspaces.find(w => w.id === root.activeId);
      save(); show("dashboard"); toast("Backup restored");
    } catch { toast("That file is not a BillKhaata backup"); }
  }).finally(() => { e.target.value = ""; });
});

document.addEventListener("keydown", e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (view === "editor") saveDraft(); return; }
  if (typing) return;
  if (e.key.toLowerCase() === "n") openEditor(null);
  if (e.key === "/") { e.preventDefault(); $("#globalSearch").focus(); }
  if (e.key === "Escape") closeModal();
});

/* ---------- CSV import + GSTR export (v0.4.0) ---------- */
const CSV_TEMPLATES = {
  clients: "name,contact,email,phone,gstin,address,state\nSharma Textiles,Priya Sharma,priya@example.com,,24ABCDE1234F1Z5,Surat,Gujarat\n",
  invoices: "invoice number,client,date,due date,description,hsn/sac,qty,rate,gst %,status,place of supply\nINV-201,Sharma Textiles,2026-12-01,2026-12-15,Website design,998314,1,45000,18,paid,Gujarat\n"
};
function importModal(kind) {
  const isClients = kind === "clients";
  $("#modalCard").innerHTML = `<form id="importForm"><h3>Import ${kind} from CSV</h3>
    <p class="muted" style="margin:0">${isClients
      ? "Bring your client list from Excel or another billing tool. Columns recognised: <strong>name</strong> (required), contact, email, phone, gstin, address, state. Duplicates (same GSTIN or same name) are skipped."
      : "Bring past invoices from Excel or another billing tool — one row per invoice. Columns recognised: <strong>client</strong> (required), invoice number, date, due date, description, hsn/sac, qty, rate (or amount), gst %, status, place of supply. Unknown clients are created; invoice numbers you already have are skipped."}</p>
    <p class="muted" style="margin:0;font-size:13px">Dates can be 2026-12-31 or 31/12/2026. Everything is read locally — the file never leaves this browser.</p>
    <div id="importResult"></div>
    <input type="file" id="importCsvFile" accept=".csv,text/csv" class="hidden">
    <div class="modal-actions">
      <button type="button" class="ghost" id="imp-template">⬇ Download template</button>
      <button type="button" class="ghost" id="cancelModal">Close</button>
      <button type="button" class="primary" id="imp-choose">Choose CSV file</button>
    </div></form>`;
  $("#modal").classList.remove("hidden");
  $("#cancelModal").addEventListener("click", closeModal);
  $("#imp-template").addEventListener("click", () =>
    download(`billkhaata-${kind}-template.csv`, CSV_TEMPLATES[kind], "text/csv"));
  $("#imp-choose").addEventListener("click", () => $("#importCsvFile").click());
  $("#importCsvFile").addEventListener("change", e => {
    const file = e.target.files[0]; if (!file) return;
    file.text().then(text => {
      const { rows } = BK.parseCsv(text);
      const result = isClients ? importClients(rows) : importInvoices(rows);
      $("#importResult").innerHTML = `<div class="insight" style="margin-top:4px">${icon("collected")}<p>${result}</p></div>`;
      save(); refreshChrome();
      if (view === "clients") renderClients();
      if (view === "invoices") renderInvoices();
      if (view === "dashboard") renderDashboard();
    }).catch(() => toast("Could not read that file"))
      .finally(() => { e.target.value = ""; });
  });
}
function importClients(rows) {
  let added = 0, skipped = 0;
  const keyOf = c => (c.gstin ? "g:" + c.gstin.toUpperCase() : "n:" + c.name.trim().toLowerCase());
  const seen = new Set(state.clients.map(keyOf));
  rows.forEach(row => {
    const c = BK.clientFromCsvRow(row);
    if (!c) { skipped++; return; }
    if (seen.has(keyOf(c))) { skipped++; return; }
    if (!STATES.includes(c.state)) c.state = state.business.state || "Gujarat";
    state.clients.push({ id: uid(), ...c });
    seen.add(keyOf(c)); added++;
  });
  return `<strong>${added} client${added === 1 ? "" : "s"} imported</strong>${skipped ? `, ${skipped} skipped (duplicate or missing name)` : ""}.`;
}
function importInvoices(rows) {
  let added = 0, skipped = 0, newClients = 0;
  const numbers = new Set(state.invoices.map(i => i.number));
  rows.forEach(row => {
    const inv = BK.invoiceFromCsvRow(row);
    if (!inv) { skipped++; return; }
    if (!inv.number) inv.number = state.business.prefix + (state.seq++);
    if (numbers.has(inv.number)) { skipped++; return; }
    let client = state.clients.find(c => c.name.trim().toLowerCase() === inv.clientName.trim().toLowerCase());
    if (!client) {
      client = { id: uid(), name: inv.clientName, contact: "", email: "", phone: "",
        address: "", gstin: "", state: STATES.includes(inv.placeOfSupply) ? inv.placeOfSupply : (state.business.state || "Gujarat") };
      state.clients.push(client); newClients++;
    }
    const date = inv.date || today();
    const record = { id: uid(), number: inv.number, clientId: client.id, date,
      due: inv.due || BK.addDays(date, 14),
      placeOfSupply: STATES.includes(inv.placeOfSupply) ? inv.placeOfSupply : (client.state || state.business.state || "Gujarat"),
      status: inv.status, discountPct: inv.discountPct || 0, notes: inv.notes || "",
      payments: [], amountReceived: 0, recurring: false,
      theme: state.business.theme || "classic", items: inv.items };
    if (record.status === "paid") {
      const grand = totals(record).grand;
      record.payments = [{ id: uid(), date, amount: grand, note: "Imported as paid" }];
      record.amountReceived = grand;
    }
    state.invoices.unshift(record);
    numbers.add(record.number); added++;
  });
  return `<strong>${added} invoice${added === 1 ? "" : "s"} imported</strong>${newClients ? `, ${newClients} new client${newClients === 1 ? "" : "s"} created` : ""}${skipped ? `, ${skipped} skipped (duplicate number or missing client)` : ""}.`;
}
function exportGstr() {
  const byId = Object.fromEntries(state.clients.map(c => [c.id, c]));
  const rows = BK.gstr1Rows(state.invoices, byId, state.business.state);
  if (rows.length < 2) { toast("No sent invoices to export yet"); return; }
  download("billkhaata-gstr1-" + today() + ".csv", BK.toCsv(rows), "text/csv");
  toast("GSTR-1 style CSV exported — share it with your CA");
}
function exportHsn() {
  const rows = BK.hsnSummaryRows(state.invoices, state.business.state);
  if (rows.length < 2) { toast("No sent invoices to summarise yet"); return; }
  download("billkhaata-hsn-summary-" + today() + ".csv", BK.toCsv(rows), "text/csv");
  toast("HSN/SAC summary exported");
}

show("dashboard");
