"use strict";
/* BillKhaata — local-first GST invoice studio. All data stays in localStorage.
   Pure money/date logic lives in js/core.js (window.BKCore). */
const BK = window.BKCore;
const KEY = "billkhaata-v1";
const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry","Outside India"];
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = iso => iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {day:"numeric", month:"short", year:"numeric"}) : "—";
const { paise, inr, inr0 } = BK;

function sampleState() {
  const c1 = uid(), c2 = uid(), c3 = uid(), c4 = uid(), c5 = uid();
  const inv = (number, clientId, daysAgo, dueIn, placeOfSupply, status, discountPct, items, extra = {}) => ({
    id: uid(), number, clientId, date: BK.addDays(today(), -daysAgo),
    due: BK.addDays(today(), dueIn), placeOfSupply, status, discountPct,
    notes: "", payments: [], amountReceived: 0, recurring: false, items, ...extra
  });
  return {
    seq: 111,
    business: { name:"Your Studio (edit in Settings)", address:"Ahmedabad, Gujarat", gstin:"", state:"Gujarat", email:"", upi:"", bank:"", prefix:"INV-", terms:"Payment due within 14 days. Thank you for your business." },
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
      inv("INV-107", c1, 34, -20, "Gujarat", "paid", 0,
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
    ]
  };
}
let state;
try { state = JSON.parse(localStorage.getItem(KEY)) || sampleState(); }
catch { state = sampleState(); }
if (!state.business || !Array.isArray(state.invoices)) state = sampleState();
/* Backward compatibility: invoices saved by older versions have no
   payments / amountReceived / recurring fields — normalise in place. */
state.invoices.forEach(i => {
  if (!Array.isArray(i.payments)) i.payments = [];
  if (typeof i.amountReceived !== "number")
    i.amountReceived = i.status === "paid" ? BK.totals(i, state.business.state).grand : 0;
  if (typeof i.recurring !== "boolean") i.recurring = false;
});
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
save();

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
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 2600); }
function download(name, text, type="application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch { toast(text); }
}
/* UPI link always asks for the balance due, never money already received. */
const upiLink = inv => BK.upiLink(state.business, inv, Math.max(balanceOf(inv), 0) || totals(inv).grand);

/* Record a payment on a saved invoice; flips status when fully covered. */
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
  save();
  toast(`Generated ${copy.number} for ${fmtDate(copy.date)} — review and send`);
  return copy;
}

/* ---------- views ---------- */
const TITLES = { dashboard:["Dashboard","Bill clients, track who paid, chase who hasn't."], invoices:["Invoices","Every invoice, its status, and what is still owed."], clients:["Clients","Saved once, reused on every invoice."], settings:["Business settings","Your details appear on every invoice."], editor:["Invoice editor","Live preview — print or save as PDF when ready."] };
function show(v) {
  view = v;
  $$(".nav").forEach(b => b.classList.toggle("active", b.dataset.view === v));
  ["dashboard","invoices","clients","settings","editor"].forEach(x => $("#view-" + x).classList.toggle("hidden", x !== v));
  $("#pageTitle").textContent = TITLES[v][0]; $("#pageSub").textContent = TITLES[v][1];
  if (v === "dashboard") renderDashboard();
  if (v === "invoices") renderInvoices();
  if (v === "clients") renderClients();
  if (v === "settings") renderSettings();
}
$$(".nav").forEach(b => b.addEventListener("click", () => show(b.dataset.view)));

function invoiceRows(list) {
  if (!list.length) return `<div class="empty"><div class="empty-mark">₹</div><h3>No invoices here yet</h3><p>Press <strong>N</strong> or “New invoice” to bill your first client.</p></div>`;
  return `<div class="card table-card"><table><thead><tr><th>Invoice</th><th>Client</th><th>Date</th><th>Due</th><th class="right">Amount</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map(inv => {
    const t = totals(inv), bal = balanceOf(inv), rec = receivedOf(inv);
    const dueGen = BK.recurringDueToGenerate(inv, today());
    return `<tr>
    <td><strong>${esc(inv.number)}</strong>${dueGen ? `<br><span class="hint">↻ Next month due to generate</span>` : ""}</td>
    <td>${esc(clientOf(inv).name)}</td>
    <td>${fmtDate(inv.date)}</td><td>${fmtDate(inv.due)}</td>
    <td class="right"><strong>${inr(t.grand)}</strong>${rec > 0 && bal > 0 ? `<br><span class="hint">${inr(bal)} balance due</span>` : ""}</td>
    <td>${badge(inv)}</td>
    <td><div class="row-actions">
      <button data-act="edit" data-id="${inv.id}">Open</button>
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
  $$("[data-act]", root).forEach(b => b.addEventListener("click", () => {
    const inv = state.invoices.find(i => i.id === b.dataset.id); if (!inv) return;
    if (b.dataset.act === "edit") openEditor(inv.id);
    if (b.dataset.act === "remind") reminderModal(inv);
    if (b.dataset.act === "next") { generateNext(inv); show(view); }
    if (b.dataset.act === "paid") { markPaid(inv); save(); toast(inv.number + " marked paid 🎉"); show(view); }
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

function renderDashboard() {
  const invs = state.invoices;
  const live = invs.filter(i => i.status !== "draft");
  const billed = live.reduce((s, i) => s + totals(i).grand, 0);
  const collected = live.reduce((s, i) => s + Math.min(receivedOf(i), totals(i).grand), 0);
  const outstandingList = live.filter(i => balanceOf(i) > 0);
  const outstanding = outstandingList.reduce((s, i) => s + balanceOf(i), 0);
  const partialCount = outstandingList.filter(i => receivedOf(i) > 0).length;
  const overdue = invs.filter(i => effStatus(i) === "overdue");
  const months = [...Array(6)].map((_, k) => {
    const d = new Date(); d.setMonth(d.getMonth() - (5 - k));
    const key = d.toISOString().slice(0, 7);
    return { label: d.toLocaleDateString("en-IN", {month:"short"}), sum: live.filter(i => (i.date || "").startsWith(key)).reduce((s, i) => s + totals(i).grand, 0) };
  });
  const max = Math.max(...months.map(m => m.sum), 1);
  const dueSoon = [...outstandingList].sort((a, b) => (a.due || "").localeCompare(b.due || "")).slice(0, 5);
  const recurringDue = invs.filter(i => BK.recurringDueToGenerate(i, today()));
  $("#view-dashboard").innerHTML = `
    <div class="stats">
      <div class="stat stat-billed"><small>Total billed</small><strong>${inr0(billed)}</strong><span>${invs.length} invoices · ${state.clients.length} clients</span></div>
      <div class="stat stat-collected"><small>Collected</small><strong>${inr0(collected)}</strong><span>${invs.filter(i=>effStatus(i)==="paid").length} fully paid${partialCount ? ` · ${partialCount} part-paid` : ""}</span></div>
      <div class="stat stat-outstanding"><small>Outstanding</small><strong>${inr0(outstanding)}</strong><span>${outstandingList.length} invoice${outstandingList.length===1?"":"s"} waiting on clients</span></div>
      <div class="stat stat-overdue"><small>Overdue</small><strong>${overdue.length}</strong><span>${inr0(overdue.reduce((s,i)=>s+balanceOf(i),0))} past due date</span></div>
    </div>
    <div class="two">
      <div class="card"><h3>Billed — last 6 months</h3><div class="bars">
        ${months.map(m => `<div class="bar" title="${m.label}: ${inr(m.sum)}"><span class="bar-val">${m.sum ? inr0(m.sum) : ""}</span><i style="height:${Math.max(3, m.sum / max * 100)}%"></i><small>${m.label}</small></div>`).join("")}
      </div></div>
      <div class="card"><h3>Needs follow-up</h3>
        ${dueSoon.length ? dueSoon.map(i => `<div class="follow-row"><div><strong>${esc(i.number)}</strong> · ${esc(clientOf(i).name)}<br><span class="muted">${inr(balanceOf(i))} balance · due ${fmtDate(i.due)}</span></div><div class="follow-side">${badge(i)}<button class="mini" data-remind="${i.id}">Remind</button></div></div>`).join("") : `<p class="muted">Nothing outstanding. Every sent invoice is paid. 🎉</p>`}
        ${recurringDue.length ? `<h3 style="margin-top:18px">Recurring due to generate</h3>${recurringDue.map(i => `<div class="follow-row"><div><strong>${esc(i.number)}</strong> · ${esc(clientOf(i).name)}<br><span class="muted">↻ Monthly · next period ${fmtDate(BK.addMonths(i.date,1))}</span></div><button class="mini" data-gennext="${i.id}">Generate next</button></div>`).join("")}` : ""}
      </div>
    </div>
    <h3 class="section-title">Recent invoices</h3>
    ${invoiceRows([...invs].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,6))}`;
  bindRowActions($("#view-dashboard"));
  $$("[data-remind]").forEach(b => b.addEventListener("click", () => reminderModal(state.invoices.find(i => i.id === b.dataset.remind))));
  $$("[data-gennext]").forEach(b => b.addEventListener("click", () => { generateNext(state.invoices.find(i => i.id === b.dataset.gennext)); renderDashboard(); }));
}

function renderInvoices() {
  const q = $("#globalSearch").value.trim().toLowerCase();
  const chips = ["all","draft","sent","partial","paid","overdue"];
  $("#statusChips").innerHTML = chips.map(c => `<button class="chip ${statusFilter===c?"active":""}" data-chip="${c}">${c === "all" ? "All" : STATUS_LABEL[c]}</button>`).join("");
  $$("[data-chip]").forEach(b => b.addEventListener("click", () => { statusFilter = b.dataset.chip; renderInvoices(); }));
  let list = state.invoices.filter(i =>
    BK.matchesStatus(i, statusFilter, state.business.state, today()) &&
    (!q || i.number.toLowerCase().includes(q) || clientOf(i).name.toLowerCase().includes(q)));
  const sort = $("#sortSelect").value;
  list.sort((a, b) => sort === "date-asc" ? (a.date||"").localeCompare(b.date||"")
    : sort === "amount-desc" ? totals(b).grand - totals(a).grand
    : sort === "due-asc" ? (a.due||"9999").localeCompare(b.due||"9999")
    : (b.date||"").localeCompare(a.date||""));
  $("#invoiceList").innerHTML = invoiceRows(list);
  bindRowActions($("#invoiceList"));
}
$("#sortSelect").addEventListener("change", renderInvoices);
$("#globalSearch").addEventListener("input", () => { if (view !== "invoices") show("invoices"); else renderInvoices(); });

function renderClients() {
  const q = $("#globalSearch").value.trim().toLowerCase();
  const list = state.clients.filter(c => !q || c.name.toLowerCase().includes(q));
  $("#clientList").innerHTML = list.length ? list.map(c => {
    const invs = state.invoices.filter(i => i.clientId === c.id);
    const owed = invs.filter(i => i.status !== "draft").reduce((s, i) => s + Math.max(balanceOf(i), 0), 0);
    const billedC = invs.filter(i => i.status !== "draft").reduce((s, i) => s + totals(i).grand, 0);
    const initial = esc((c.name || "?").trim().charAt(0).toUpperCase());
    return `<div class="card client-card">
      <div class="client-head"><span class="avatar">${initial}</span><div><h3>${esc(c.name)}</h3>${c.contact ? `<p>${esc(c.contact)}</p>` : ""}</div></div>
      ${c.email ? `<p>${esc(c.email)}</p>` : ""}
      <p>${esc(c.address || "")}${c.state ? " · " + esc(c.state) : ""}</p>
      ${c.gstin ? `<p>GSTIN: ${esc(c.gstin)}</p>` : ""}
      <div class="client-nums"><div><strong>${invs.length}</strong><span>invoices</span></div><div><strong>${inr0(billedC)}</strong><span>billed</span></div><div><strong class="${owed ? "owed" : ""}">${inr0(owed)}</strong><span>outstanding</span></div></div>
      <div class="row-actions" style="margin-top:12px">
        <button data-client-bill="${c.id}">New invoice</button>
        <button data-client-edit="${c.id}">Edit</button>
        <button data-client-del="${c.id}" class="danger">Delete</button>
      </div></div>`;
  }).join("") : `<div class="empty"><div class="empty-mark">₹</div><h3>No clients yet</h3><p>Add your first client to start billing.</p></div>`;
  $$("[data-client-bill]").forEach(b => b.addEventListener("click", () => openEditor(null, b.dataset.clientBill)));
  $$("[data-client-edit]").forEach(b => b.addEventListener("click", () => clientModal(b.dataset.clientEdit)));
  $$("[data-client-del]").forEach(b => b.addEventListener("click", () => {
    const c = state.clients.find(x => x.id === b.dataset.clientDel);
    if (confirm("Delete client " + c.name + "? Their invoices stay, marked as deleted client.")) {
      state.clients = state.clients.filter(x => x.id !== c.id); save(); renderClients(); toast("Client deleted");
    }
  }));
}
$("#addClientBtn").addEventListener("click", () => clientModal(null));

function closeModal() { $("#modal").classList.add("hidden"); }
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
    <label>State (place of supply)<select name="state">${STATES.map(s => `<option ${s===c.state?"selected":""}>${s}</option>`).join("")}</select></label>
    <div style="display:flex;gap:9px;justify-content:flex-end"><button type="button" class="ghost" id="cancelModal">Cancel</button><button class="primary">Save client</button></div></form>`;
  $("#modal").classList.remove("hidden");
  $("#cancelModal").addEventListener("click", closeModal);
  $("#clientForm").addEventListener("submit", e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (id) Object.assign(c, data); else state.clients.push({ id: uid(), ...data });
    save(); closeModal(); toast("Client saved"); if (view === "clients") renderClients();
    if (view === "editor") renderEditorForm();
  });
}

/* ---------- payment reminder generator ---------- */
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
    <p class="muted" style="margin:0">${esc(c.name)} · balance due <strong>${inr(Math.max(balanceOf(inv),0))}</strong> · due ${fmtDate(inv.due)}</p>
    <label>Tone<select id="r-tone"><option value="gentle">Gentle — friendly nudge</option><option value="firm">Firm — overdue follow-up</option></select></label>
    <label>Message<textarea id="r-text" rows="8" readonly></textarea></label>
    <p class="muted" style="margin:0;font-size:13px">${c.phone ? "WhatsApp will open a chat with this client's saved number." : "No WhatsApp number saved for this client — WhatsApp will open the share picker, or just copy the message."}</p>
    <div style="display:flex;gap:9px;justify-content:flex-end;flex-wrap:wrap">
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

/* ---------- editor ---------- */
function openEditor(id, clientId) {
  editingId = id;
  if (id) draft = JSON.parse(JSON.stringify(state.invoices.find(i => i.id === id)));
  else draft = { id: uid(), number: state.business.prefix + state.seq, clientId: clientId || (state.clients[0] || {}).id || "", date: today(), due: BK.addDays(today(), 14), placeOfSupply: "", status: "draft", discountPct: 0, notes: "", payments: [], amountReceived: 0, recurring: false, items: [{ desc:"", sac:"998314", qty:1, rate:0, gst:18 }] };
  if (!Array.isArray(draft.payments)) draft.payments = [];
  const c = state.clients.find(x => x.id === draft.clientId);
  if (!draft.placeOfSupply) draft.placeOfSupply = (c && c.state) || state.business.state || "Gujarat";
  show("editor"); renderEditorForm();
}
$("#newInvoiceBtn").addEventListener("click", () => openEditor(null));

function renderEditorForm() {
  const f = $("#invoiceForm");
  f.innerHTML = `
    <div class="form-row">
      <label>Client<select id="f-client">${state.clients.map(c => `<option value="${c.id}" ${c.id===draft.clientId?"selected":""}>${esc(c.name)}</option>`).join("")}</select></label>
      <label>&nbsp;<button type="button" class="ghost" id="f-addclient">+ New client</button></label>
    </div>
    <div class="form-row">
      <label>Invoice number<input id="f-number" value="${esc(draft.number)}"></label>
      <label>Status<select id="f-status">${["draft","sent","paid"].map(s => `<option ${s===draft.status?"selected":""}>${s}</option>`).join("")}</select></label>
    </div>
    <div class="form-row">
      <label>Invoice date<input id="f-date" type="date" value="${draft.date}"></label>
      <label>Due date<input id="f-due" type="date" value="${draft.due}"></label>
    </div>
    <label>Place of supply<select id="f-place">${STATES.map(s => `<option ${s===draft.placeOfSupply?"selected":""}>${s}</option>`).join("")}</select></label>
    <label class="check-row"><input type="checkbox" id="f-recurring" ${draft.recurring ? "checked" : ""}>
      <span><strong>Recurring monthly</strong><small>Retainer / subscription billing — generate next month's invoice in one click.</small></span></label>
    <div class="items-head"><strong>Items</strong><button type="button" class="ghost" id="f-additem">+ Add item</button></div>
    <div class="item-row item-head"><span>Description</span><span>HSN/SAC</span><span>Qty</span><span>Rate ₹</span><span>GST %</span><span></span></div>
    <div id="f-items"></div>
    <div class="form-row">
      <label>Discount %<input id="f-discount" type="number" min="0" max="100" step="0.5" value="${draft.discountPct}"></label>
      <label>Notes<input id="f-notes" value="${esc(draft.notes)}" placeholder="Optional note on invoice"></label>
    </div>
    <div class="payments-box">
      <div class="items-head"><strong>Payments received</strong><span class="muted" id="f-pay-summary"></span></div>
      <div id="f-payments"></div>
      <div class="pay-add">
        <input id="p-date" type="date" value="${today()}" aria-label="Payment date">
        <input id="p-amount" type="number" min="0" step="any" placeholder="Amount ₹" aria-label="Payment amount in rupees">
        <input id="p-note" placeholder="Note (UPI / bank / cash)" aria-label="Payment note">
        <button type="button" class="ghost" id="p-add">+ Record</button>
      </div>
    </div>
    <div class="totals" id="f-totals"></div>
    <div style="display:flex;gap:9px;justify-content:flex-end;flex-wrap:wrap">
      <button type="button" class="ghost" id="f-back">← All invoices</button>
      ${draft.recurring ? `<button type="button" class="ghost" id="f-gennext">↻ Generate next month</button>` : ""}
      <button type="submit" class="primary">Save invoice (Ctrl+S)</button>
    </div>`;
  renderItemRows(); renderPaymentRows(); updatePreview();
  const sync = () => {
    draft.clientId = $("#f-client").value; draft.number = $("#f-number").value;
    draft.status = $("#f-status").value; draft.date = $("#f-date").value; draft.due = $("#f-due").value;
    draft.placeOfSupply = $("#f-place").value; draft.discountPct = Number($("#f-discount").value) || 0;
    draft.notes = $("#f-notes").value; draft.recurring = $("#f-recurring").checked;
    updatePreview();
  };
  f.oninput = sync; f.onchange = sync; // property assignment: re-renders must not stack listeners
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
    : `<p class="muted" style="margin:4px 0 8px;font-size:13.5px">Advance or part-payment? Record it here — the invoice shows the balance due and the UPI link asks only for the rest.</p>`;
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
    <select data-i="${i}" data-k="gst" class="gst-select">${[0,5,12,18,28].map(g => `<option value="${g}" ${Number(it.gst)===g?"selected":""}>${g}%</option>`).join("")}</select>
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
  if (draft.status !== "draft" && totals(draft).grand > 0 && balanceOf(draft) <= 0) draft.status = "paid";
  const idx = state.invoices.findIndex(i => i.id === draft.id);
  if (idx >= 0) state.invoices[idx] = JSON.parse(JSON.stringify(draft));
  else { state.invoices.unshift(JSON.parse(JSON.stringify(draft))); state.seq++; }
  save(); toast("Saved " + draft.number);
  if (!stay) show("invoices");
}
function updatePreview() {
  if (!draft) return;
  const t = totals(draft), b = state.business, c = clientOf(draft);
  const rec = receivedOf(draft), bal = balanceOf(draft);
  const partial = rec > 0 && bal > 0;
  $("#f-totals").innerHTML = `
    <div><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
    ${t.discount ? `<div><span>Discount</span><span>− ${inr(t.discount)}</span></div>` : ""}
    ${t.intra ? `<div><span>CGST + SGST</span><span>${inr(t.tax)}</span></div>` : `<div><span>IGST</span><span>${inr(t.tax)}</span></div>`}
    ${t.roundOff ? `<div><span>Round off</span><span>${inr(t.roundOff)}</span></div>` : ""}
    <div class="grand"><span>Total</span><span>${inr(t.grand)}</span></div>
    ${rec > 0 ? `<div><span>Amount received</span><span>− ${inr(rec)}</span></div>
    <div class="grand balance"><span>Balance due</span><span>${inr(Math.max(bal, 0))}</span></div>` : ""}`;
  const upi = upiLink(draft);
  $("#invoicePreview").innerHTML = `
    <div class="inv-head">
      <div><div class="tax-label">Tax Invoice</div><h2>${esc(b.name)}</h2>
      <div class="inv-from">${esc(b.address)}${b.email ? "<br>" + esc(b.email) : ""}${b.gstin ? "<br>GSTIN: " + esc(b.gstin) : ""}</div></div>
      <div class="right inv-meta-box"><strong>${esc(draft.number)}</strong><br>Date: ${fmtDate(draft.date)}<br>Due: ${fmtDate(draft.due)}<br>${badge(draft)}</div>
    </div>
    <div class="meta">
      <div><span class="meta-label">Billed to</span><strong>${esc(c.name)}</strong>${c.contact ? "<br>" + esc(c.contact) : ""}${c.address ? "<br>" + esc(c.address) : ""}${c.email ? "<br>" + esc(c.email) : ""}${c.gstin ? "<br>GSTIN: " + esc(c.gstin) : ""}</div>
      <div class="right"><span class="meta-label">Place of supply</span>${esc(draft.placeOfSupply)}<br><span class="muted">${t.intra ? "Intra-state · CGST + SGST" : "Inter-state · IGST"}</span></div>
    </div>
    <table><thead><tr><th>Description</th><th>HSN/SAC</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">GST</th><th class="right">Amount</th></tr></thead>
    <tbody>${t.lines.map(l => `<tr><td>${esc(l.desc) || "—"}</td><td>${esc(l.sac)}</td><td class="right">${l.qty}</td><td class="right">${inr(paise(l.rate))}</td><td class="right">${l.gst}%</td><td class="right">${inr(l.base)}</td></tr>`).join("")}</tbody></table>
    <div class="sheet-totals totals">
      <div><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
      ${t.discount ? `<div><span>Discount (${draft.discountPct}%)</span><span>− ${inr(t.discount)}</span></div>` : ""}
      ${t.intra ? `<div><span>CGST</span><span>${inr(t.cgst)}</span></div><div><span>SGST</span><span>${inr(t.sgst)}</span></div>` : `<div><span>IGST</span><span>${inr(t.igst)}</span></div>`}
      ${t.roundOff ? `<div><span>Round off</span><span>${inr(t.roundOff)}</span></div>` : ""}
      <div class="grand"><span>${partial ? "Invoice total" : "Total due"}</span><span>${inr(t.grand)}</span></div>
      ${partial ? `<div><span>Amount received</span><span>− ${inr(rec)}</span></div>
      <div class="grand balance"><span>Balance due</span><span>${inr(bal)}</span></div>` : ""}
      ${!partial && rec > 0 && bal <= 0 ? `<div><span>Amount received</span><span>${inr(rec)}</span></div>
      <div class="grand balance"><span>Balance due</span><span>${inr(0)}</span></div>` : ""}
    </div>
    <p class="words"><strong>Amount in words:</strong> ${amountInWords((partial ? bal : t.grand) / 100)}${partial ? " (balance due)" : ""}</p>
    ${draft.notes ? `<p>${esc(draft.notes)}</p>` : ""}
    ${(b.upi || b.bank) ? `<div class="pay"><strong>Pay via UPI / bank</strong>${b.upi ? `<br>UPI ID: <strong>${esc(b.upi)}</strong>${upi ? `<br><span class="muted">${esc(upi)}</span>` : ""}` : ""}${b.bank ? `<br>${esc(b.bank)}` : ""}</div>` : ""}
    <p class="muted" style="margin-top:18px">${esc(b.terms)}</p>
    <p class="signoff">For ${esc(b.name)}<br><br>___________________<br><span class="muted">Authorised signatory</span></p>`;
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

/* ---------- settings / data ---------- */
function renderSettings() {
  const b = state.business;
  $("#view-settings").innerHTML = `<div class="settings-grid">
    <form class="card" id="bizForm"><h3>Your business</h3>
      <p class="muted card-sub">These details appear on every invoice you send.</p>
      <label>Business name<input name="name" value="${esc(b.name)}"></label>
      <label>Address<input name="address" value="${esc(b.address)}"></label>
      <div class="form-row"><label>GSTIN (optional)<input name="gstin" value="${esc(b.gstin)}"></label>
      <label>State<select name="state">${STATES.map(s => `<option ${s===b.state?"selected":""}>${s}</option>`).join("")}</select></label></div>
      <div class="form-row"><label>Email<input name="email" type="email" value="${esc(b.email)}"></label>
      <label>Invoice prefix<input name="prefix" value="${esc(b.prefix)}"></label></div>
      <label>UPI ID (for pay link)<input name="upi" placeholder="yourname@okbank" value="${esc(b.upi)}"></label>
      <label>Bank details (shown on invoice)<textarea name="bank" rows="2">${esc(b.bank)}</textarea></label>
      <label>Default terms<textarea name="terms" rows="2">${esc(b.terms)}</textarea></label>
      <button class="primary">Save settings</button>
    </form>
    <div class="card"><h3>Your data</h3>
      <p class="muted card-sub">Everything is stored only in this browser (localStorage). Export a backup regularly — clearing browser data erases it.</p>
      <div style="display:grid;gap:9px">
        <button class="ghost" id="s-backup">⬇ Backup all data (JSON)</button>
        <button class="ghost" id="s-import">⬆ Restore from backup (JSON)</button>
        <button class="ghost" id="s-csv">⬇ Export invoices (CSV for CA / Excel)</button>
        <button class="ghost" id="s-sample">Reset to sample data</button>
        <button class="ghost danger" id="s-clear">Erase all data</button>
      </div>
      <div class="settings-note">
        <strong>How the new bits work</strong>
        <ul>
          <li><strong>Part-payments:</strong> open an invoice, record each amount received — balance due, status and the UPI link update automatically.</li>
          <li><strong>Reminders:</strong> “Remind” on any unpaid invoice writes a polite message (gentle or firm) ready to copy or send on WhatsApp.</li>
          <li><strong>Recurring:</strong> tick “Recurring monthly” on a retainer invoice, then “Generate next” each month.</li>
        </ul>
      </div>
      <p class="muted" style="margin-top:16px">Shortcuts: <strong>N</strong> new invoice · <strong>/</strong> search · <strong>Ctrl+S</strong> save in editor.</p>
    </div></div>`;
  $("#bizForm").addEventListener("submit", e => {
    e.preventDefault(); Object.assign(state.business, Object.fromEntries(new FormData(e.target)));
    save(); toast("Settings saved");
  });
  $("#s-backup").addEventListener("click", backup);
  $("#s-csv").addEventListener("click", exportCsv);
  $("#s-import").addEventListener("click", () => $("#importFile").click());
  $("#s-sample").addEventListener("click", () => { if (confirm("Replace current data with sample data?")) { state = sampleState(); save(); show("dashboard"); toast("Sample data loaded"); } });
  $("#s-clear").addEventListener("click", () => { if (confirm("Erase ALL invoices, clients and settings from this browser?")) { state = sampleState(); state.invoices = []; state.clients = []; save(); show("dashboard"); toast("All data erased"); } });
}
function backup() { download("billkhaata-backup-" + today() + ".json", JSON.stringify(state, null, 2)); toast("Backup downloaded"); }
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
      if (!data.business || !Array.isArray(data.invoices) || !Array.isArray(data.clients)) throw new Error("bad file");
      data.invoices.forEach(i => {
        if (!Array.isArray(i.payments)) i.payments = [];
        if (typeof i.amountReceived !== "number") i.amountReceived = i.status === "paid" ? BK.totals(i, data.business.state).grand : 0;
        if (typeof i.recurring !== "boolean") i.recurring = false;
      });
      state = data; save(); show("dashboard"); toast("Backup restored");
    } catch { toast("That file is not a BillKhaata backup"); }
  });
  e.target.value = "";
});

document.addEventListener("keydown", e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (view === "editor") saveDraft(); return; }
  if (typing) return;
  if (e.key.toLowerCase() === "n") openEditor(null);
  if (e.key === "/") { e.preventDefault(); $("#globalSearch").focus(); }
  if (e.key === "Escape") closeModal();
});

show("dashboard");
