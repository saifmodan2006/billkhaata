"use strict";
/* BillKhaata — local-first GST invoice studio. All data stays in localStorage. */
const KEY = "billkhaata-v1";
const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry","Outside India"];
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const fmtDate = iso => iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {day:"numeric", month:"short", year:"numeric"}) : "—";

function sampleState() {
  const c1 = uid(), c2 = uid(), c3 = uid();
  return {
    seq: 104,
    business: { name:"Your Studio (edit in Settings)", address:"Ahmedabad, Gujarat", gstin:"", state:"Gujarat", email:"", upi:"", bank:"", prefix:"INV-", terms:"Payment due within 14 days. Thank you for your business." },
    clients: [
      { id:c1, name:"Sharma Textiles", contact:"Priya Sharma", email:"priya@example.com", phone:"", address:"Surat, Gujarat", gstin:"", state:"Gujarat" },
      { id:c2, name:"Northwind Retail", contact:"Alex Morgan", email:"alex@example.com", phone:"", address:"Mumbai, Maharashtra", gstin:"", state:"Maharashtra" },
      { id:c3, name:"Cafe Aroma", contact:"", email:"hello@example.com", phone:"", address:"Ahmedabad, Gujarat", gstin:"", state:"Gujarat" }
    ],
    invoices: [
      { id:uid(), number:"INV-101", clientId:c1, date:addDays(today(),-32), due:addDays(today(),-18), placeOfSupply:"Gujarat", status:"paid", discountPct:0, notes:"", items:[{desc:"AI automation setup", sac:"998314", qty:1, rate:45000, gst:18}] },
      { id:uid(), number:"INV-102", clientId:c2, date:addDays(today(),-12), due:addDays(today(),2), placeOfSupply:"Maharashtra", status:"sent", discountPct:5, notes:"Includes 30 days support.", items:[{desc:"Website design & development", sac:"998314", qty:1, rate:60000, gst:18},{desc:"Monthly maintenance", sac:"998314", qty:1, rate:5000, gst:18}] },
      { id:uid(), number:"INV-103", clientId:c3, date:addDays(today(),-40), due:addDays(today(),-26), placeOfSupply:"Gujarat", status:"sent", discountPct:0, notes:"", items:[{desc:"Social media creatives (pack of 12)", sac:"998361", qty:1, rate:12000, gst:18}] }
    ]
  };
}
let state;
try { state = JSON.parse(localStorage.getItem(KEY)) || sampleState(); }
catch { state = sampleState(); }
if (!state.business || !Array.isArray(state.invoices)) state = sampleState();
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
save();

let view = "dashboard", statusFilter = "all", editingId = null, draft = null;

/* ---------- money math (integer paise internally) ---------- */
const paise = rupees => Math.round((Number(rupees) || 0) * 100);
function totals(inv) {
  let subtotal = 0, tax = 0;
  const lines = (inv.items || []).map(it => {
    const base = Math.round((Number(it.qty) || 0) * paise(it.rate));
    const lineTax = Math.round(base * (Number(it.gst) || 0) / 100 * (1 - (Number(inv.discountPct) || 0) / 100));
    subtotal += base; tax += lineTax;
    return { ...it, base, lineTax };
  });
  const discount = Math.round(subtotal * (Number(inv.discountPct) || 0) / 100);
  const taxable = subtotal - discount;
  const intra = state.business.state && inv.placeOfSupply && state.business.state === inv.placeOfSupply;
  const cgst = intra ? Math.round(tax / 2) : 0, sgst = intra ? tax - cgst : 0, igst = intra ? 0 : tax;
  const raw = taxable + tax;
  const grand = Math.round(raw / 100) * 100; // round to nearest rupee
  return { lines, subtotal, discount, taxable, tax, cgst, sgst, igst, intra, roundOff: grand - raw, grand };
}
const inr = p => "₹" + (p / 100).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
const inr0 = p => "₹" + Math.round(p / 100).toLocaleString("en-IN");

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
const clientOf = inv => state.clients.find(c => c.id === inv.clientId) || { name:"(deleted client)" };
const effStatus = inv => (inv.status === "sent" && inv.due && inv.due < today()) ? "overdue" : inv.status;
const badge = inv => { const s = effStatus(inv); return `<span class="badge b-${s}">${s[0].toUpperCase() + s.slice(1)}</span>`; };

function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 2600); }
function download(name, text, type="application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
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
  if (!list.length) return `<div class="empty"><h3>No invoices here yet</h3><p>Press <strong>N</strong> or “New invoice” to bill your first client.</p></div>`;
  return `<div class="card" style="padding:6px 14px"><table><thead><tr><th>Invoice</th><th>Client</th><th>Date</th><th>Due</th><th class="right">Amount</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map(inv => `<tr>
    <td><strong>${esc(inv.number)}</strong></td><td>${esc(clientOf(inv).name)}</td>
    <td>${fmtDate(inv.date)}</td><td>${fmtDate(inv.due)}</td>
    <td class="right"><strong>${inr(totals(inv).grand)}</strong></td><td>${badge(inv)}</td>
    <td><div class="row-actions">
      <button data-act="edit" data-id="${inv.id}">Open</button>
      ${inv.status !== "paid" ? `<button data-act="paid" data-id="${inv.id}">Mark paid</button>` : ""}
      <button data-act="dup" data-id="${inv.id}">Duplicate</button>
      <button data-act="del" data-id="${inv.id}" class="danger">Delete</button>
    </div></td></tr>`).join("")}
  </tbody></table></div>`;
}
function bindRowActions(root) {
  $$("[data-act]", root).forEach(b => b.addEventListener("click", () => {
    const inv = state.invoices.find(i => i.id === b.dataset.id); if (!inv) return;
    if (b.dataset.act === "edit") openEditor(inv.id);
    if (b.dataset.act === "paid") { inv.status = "paid"; save(); toast(inv.number + " marked paid 🎉"); show(view); }
    if (b.dataset.act === "dup") {
      const copy = JSON.parse(JSON.stringify(inv));
      copy.id = uid(); copy.number = state.business.prefix + (state.seq++); copy.date = today(); copy.due = addDays(today(), 14); copy.status = "draft";
      state.invoices.unshift(copy); save(); toast("Duplicated as " + copy.number); show(view);
    }
    if (b.dataset.act === "del" && confirm("Delete invoice " + inv.number + "? This cannot be undone.")) {
      state.invoices = state.invoices.filter(i => i.id !== inv.id); save(); toast("Deleted " + inv.number); show(view);
    }
  }));
}

function renderDashboard() {
  const invs = state.invoices;
  const billed = invs.filter(i => i.status !== "draft").reduce((s, i) => s + totals(i).grand, 0);
  const collected = invs.filter(i => i.status === "paid").reduce((s, i) => s + totals(i).grand, 0);
  const outstanding = invs.filter(i => i.status === "sent").reduce((s, i) => s + totals(i).grand, 0);
  const overdue = invs.filter(i => effStatus(i) === "overdue");
  const months = [...Array(6)].map((_, k) => {
    const d = new Date(); d.setMonth(d.getMonth() - (5 - k));
    const key = d.toISOString().slice(0, 7);
    return { label: d.toLocaleDateString("en-IN", {month:"short"}), sum: invs.filter(i => i.status !== "draft" && (i.date || "").startsWith(key)).reduce((s, i) => s + totals(i).grand, 0) };
  });
  const max = Math.max(...months.map(m => m.sum), 1);
  const dueSoon = invs.filter(i => i.status === "sent").sort((a, b) => (a.due || "").localeCompare(b.due || "")).slice(0, 5);
  $("#view-dashboard").innerHTML = `
    <div class="stats">
      <div class="stat"><small>Total billed</small><strong>${inr0(billed)}</strong><span>${invs.length} invoices</span></div>
      <div class="stat"><small>Collected</small><strong style="color:var(--green)">${inr0(collected)}</strong><span>${invs.filter(i=>i.status==="paid").length} paid</span></div>
      <div class="stat"><small>Outstanding</small><strong style="color:var(--amber)">${inr0(outstanding)}</strong><span>waiting on clients</span></div>
      <div class="stat"><small>Overdue</small><strong style="color:var(--red)">${overdue.length}</strong><span>${inr0(overdue.reduce((s,i)=>s+totals(i).grand,0))} past due date</span></div>
    </div>
    <div class="two">
      <div class="card"><h3>Billed — last 6 months</h3><div class="bars">
        ${months.map(m => `<div class="bar" title="${m.label}: ${inr(m.sum)}"><i style="height:${Math.max(3, m.sum / max * 100)}%"></i><small>${m.label}</small></div>`).join("")}
      </div></div>
      <div class="card"><h3>Needs follow-up</h3>
        ${dueSoon.length ? dueSoon.map(i => `<p style="margin:9px 0"><strong>${esc(i.number)}</strong> · ${esc(clientOf(i).name)}<br><span class="muted">${inr(totals(i).grand)} · due ${fmtDate(i.due)}</span> ${badge(i)}</p>`).join("") : `<p class="muted">Nothing outstanding. Every sent invoice is paid. 🎉</p>`}
      </div>
    </div>
    <h3 style="margin:22px 0 12px">Recent invoices</h3>
    ${invoiceRows([...invs].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,6))}`;
  bindRowActions($("#view-dashboard"));
}

function renderInvoices() {
  const q = $("#globalSearch").value.trim().toLowerCase();
  const chips = ["all","draft","sent","paid","overdue"];
  $("#statusChips").innerHTML = chips.map(c => `<button class="chip ${statusFilter===c?"active":""}" data-chip="${c}">${c[0].toUpperCase()+c.slice(1)}</button>`).join("");
  $$("[data-chip]").forEach(b => b.addEventListener("click", () => { statusFilter = b.dataset.chip; renderInvoices(); }));
  let list = state.invoices.filter(i =>
    (statusFilter === "all" || effStatus(i) === statusFilter) &&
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
    const owed = invs.filter(i => i.status === "sent").reduce((s, i) => s + totals(i).grand, 0);
    return `<div class="card client-card"><h3>${esc(c.name)}</h3>
      ${c.contact ? `<p>${esc(c.contact)}</p>` : ""}${c.email ? `<p>${esc(c.email)}</p>` : ""}
      <p>${esc(c.address || "")}${c.state ? " · " + esc(c.state) : ""}</p>
      ${c.gstin ? `<p>GSTIN: ${esc(c.gstin)}</p>` : ""}
      <p><strong>${invs.length}</strong> invoices · <strong>${inr0(owed)}</strong> outstanding</p>
      <div class="row-actions" style="margin-top:10px">
        <button data-client-bill="${c.id}">New invoice</button>
        <button data-client-edit="${c.id}">Edit</button>
        <button data-client-del="${c.id}" class="danger">Delete</button>
      </div></div>`;
  }).join("") : `<div class="empty"><h3>No clients yet</h3><p>Add your first client to start billing.</p></div>`;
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

/* ---------- editor ---------- */
function openEditor(id, clientId) {
  editingId = id;
  if (id) draft = JSON.parse(JSON.stringify(state.invoices.find(i => i.id === id)));
  else draft = { id: uid(), number: state.business.prefix + state.seq, clientId: clientId || (state.clients[0] || {}).id || "", date: today(), due: addDays(today(), 14), placeOfSupply: "", status: "draft", discountPct: 0, notes: "", items: [{ desc:"", sac:"998314", qty:1, rate:0, gst:18 }] };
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
    <div class="items-head"><strong>Items</strong><button type="button" class="ghost" id="f-additem">+ Add item</button></div>
    <div class="item-row" style="font-size:12px;color:var(--muted);font-weight:700"><span>Description</span><span>HSN/SAC</span><span>Qty</span><span>Rate ₹</span><span>GST %</span><span></span></div>
    <div id="f-items"></div>
    <div class="form-row">
      <label>Discount %<input id="f-discount" type="number" min="0" max="100" step="0.5" value="${draft.discountPct}"></label>
      <label>Notes<input id="f-notes" value="${esc(draft.notes)}" placeholder="Optional note on invoice"></label>
    </div>
    <div class="totals" id="f-totals"></div>
    <div style="display:flex;gap:9px;justify-content:flex-end">
      <button type="button" class="ghost" id="f-back">← All invoices</button>
      <button type="submit" class="primary">Save invoice (Ctrl+S)</button>
    </div>`;
  renderItemRows(); updatePreview();
  const sync = () => {
    draft.clientId = $("#f-client").value; draft.number = $("#f-number").value;
    draft.status = $("#f-status").value; draft.date = $("#f-date").value; draft.due = $("#f-due").value;
    draft.placeOfSupply = $("#f-place").value; draft.discountPct = Number($("#f-discount").value) || 0;
    draft.notes = $("#f-notes").value; updatePreview();
  };
  f.addEventListener("input", sync); f.addEventListener("change", sync);
  $("#f-client").addEventListener("change", () => { const c = state.clients.find(x => x.id === draft.clientId); if (c && c.state) { draft.placeOfSupply = c.state; $("#f-place").value = c.state; updatePreview(); } });
  $("#f-addclient").addEventListener("click", () => clientModal(null));
  $("#f-additem").addEventListener("click", () => { draft.items.push({ desc:"", sac:"998314", qty:1, rate:0, gst:18 }); renderItemRows(); updatePreview(); });
  $("#f-back").addEventListener("click", () => show("invoices"));
  f.addEventListener("submit", e => { e.preventDefault(); saveDraft(); });
}
function renderItemRows() {
  $("#f-items").innerHTML = draft.items.map((it, i) => `<div class="item-row">
    <input data-i="${i}" data-k="desc" placeholder="Service / product" value="${esc(it.desc)}">
    <input data-i="${i}" data-k="sac" value="${esc(it.sac)}">
    <input data-i="${i}" data-k="qty" type="number" min="0" step="any" value="${it.qty}">
    <input data-i="${i}" data-k="rate" type="number" min="0" step="any" value="${it.rate}">
    <select data-i="${i}" data-k="gst" style="border:1px solid var(--line);border-radius:8px;padding:8px">${[0,5,12,18,28].map(g => `<option value="${g}" ${Number(it.gst)===g?"selected":""}>${g}%</option>`).join("")}</select>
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
function saveDraft() {
  if (!draft.clientId) { toast("Add a client first"); return; }
  const idx = state.invoices.findIndex(i => i.id === draft.id);
  if (idx >= 0) state.invoices[idx] = JSON.parse(JSON.stringify(draft));
  else { state.invoices.unshift(JSON.parse(JSON.stringify(draft))); state.seq++; }
  save(); toast("Saved " + draft.number); show("invoices");
}
function upiLink(inv) {
  const b = state.business; if (!b.upi) return "";
  const amt = (totals(inv).grand / 100).toFixed(2);
  return `upi://pay?pa=${encodeURIComponent(b.upi)}&pn=${encodeURIComponent(b.name)}&am=${amt}&cu=INR&tn=${encodeURIComponent("Invoice " + inv.number)}`;
}
function updatePreview() {
  if (!draft) return;
  const t = totals(draft), b = state.business, c = clientOf(draft);
  $("#f-totals").innerHTML = `
    <div><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
    ${t.discount ? `<div><span>Discount</span><span>− ${inr(t.discount)}</span></div>` : ""}
    ${t.intra ? `<div><span>CGST + SGST</span><span>${inr(t.tax)}</span></div>` : `<div><span>IGST</span><span>${inr(t.tax)}</span></div>`}
    ${t.roundOff ? `<div><span>Round off</span><span>${inr(t.roundOff)}</span></div>` : ""}
    <div class="grand"><span>Total</span><span>${inr(t.grand)}</span></div>`;
  const upi = upiLink(draft);
  $("#invoicePreview").innerHTML = `
    <div class="inv-head">
      <div><div class="tax-label">Tax Invoice</div><h2>${esc(b.name)}</h2>
      <div>${esc(b.address)}${b.email ? "<br>" + esc(b.email) : ""}${b.gstin ? "<br>GSTIN: " + esc(b.gstin) : ""}</div></div>
      <div class="right"><strong>${esc(draft.number)}</strong><br>Date: ${fmtDate(draft.date)}<br>Due: ${fmtDate(draft.due)}<br>${badge(draft)}</div>
    </div>
    <div class="meta">
      <div><strong>Billed to</strong><br><strong>${esc(c.name)}</strong>${c.contact ? "<br>" + esc(c.contact) : ""}${c.address ? "<br>" + esc(c.address) : ""}${c.email ? "<br>" + esc(c.email) : ""}${c.gstin ? "<br>GSTIN: " + esc(c.gstin) : ""}</div>
      <div class="right"><strong>Place of supply</strong><br>${esc(draft.placeOfSupply)}<br><span class="muted">${t.intra ? "Intra-state · CGST + SGST" : "Inter-state · IGST"}</span></div>
    </div>
    <table><thead><tr><th>Description</th><th>HSN/SAC</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">GST</th><th class="right">Amount</th></tr></thead>
    <tbody>${t.lines.map(l => `<tr><td>${esc(l.desc) || "—"}</td><td>${esc(l.sac)}</td><td class="right">${l.qty}</td><td class="right">${inr(paise(l.rate))}</td><td class="right">${l.gst}%</td><td class="right">${inr(l.base)}</td></tr>`).join("")}</tbody></table>
    <div style="margin-left:auto;max-width:320px" class="totals">
      <div><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
      ${t.discount ? `<div><span>Discount (${draft.discountPct}%)</span><span>− ${inr(t.discount)}</span></div>` : ""}
      ${t.intra ? `<div><span>CGST</span><span>${inr(t.cgst)}</span></div><div><span>SGST</span><span>${inr(t.sgst)}</span></div>` : `<div><span>IGST</span><span>${inr(t.igst)}</span></div>`}
      ${t.roundOff ? `<div><span>Round off</span><span>${inr(t.roundOff)}</span></div>` : ""}
      <div class="grand"><span>Total due</span><span>${inr(t.grand)}</span></div>
    </div>
    <p class="words"><strong>Amount in words:</strong> ${amountInWords(t.grand / 100)}</p>
    ${draft.notes ? `<p>${esc(draft.notes)}</p>` : ""}
    ${(b.upi || b.bank) ? `<div class="pay"><strong>Pay via UPI / bank</strong>${b.upi ? `<br>UPI ID: <strong>${esc(b.upi)}</strong>${upi ? `<br><span class="muted">${esc(upi)}</span>` : ""}` : ""}${b.bank ? `<br>${esc(b.bank)}` : ""}</div>` : ""}
    <p class="muted" style="margin-top:18px">${esc(b.terms)}</p>
    <p style="text-align:right;margin-top:34px">For ${esc(b.name)}<br><br>___________________<br><span class="muted">Authorised signatory</span></p>`;
}
$("#printBtn").addEventListener("click", () => window.print());
$("#copyUpiBtn").addEventListener("click", async () => {
  const link = draft && upiLink(draft);
  if (!link) { toast("Add your UPI ID in Business settings first"); return; }
  try { await navigator.clipboard.writeText(link); toast("UPI pay link copied"); }
  catch { toast(link); }
});
$("#whatsappBtn").addEventListener("click", () => {
  if (!draft) return;
  const c = clientOf(draft), t = totals(draft);
  const text = `Hello ${c.contact || c.name}, sharing invoice ${draft.number} for ${inr(t.grand)} (due ${fmtDate(draft.due)}).${upiLink(draft) ? "\nPay via UPI: " + upiLink(draft) : ""}\nThank you! — ${state.business.name}`;
  const phone = (c.phone || "").replace(/\D/g, "");
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
});

/* ---------- settings / data ---------- */
function renderSettings() {
  const b = state.business;
  $("#view-settings").innerHTML = `<div class="settings-grid">
    <form class="card" id="bizForm"><h3>Your business</h3>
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
      <p class="muted">Everything is stored only in this browser (localStorage). Export a backup regularly — clearing browser data erases it.</p>
      <div style="display:grid;gap:9px">
        <button class="ghost" id="s-backup">⬇ Backup all data (JSON)</button>
        <button class="ghost" id="s-import">⬆ Restore from backup (JSON)</button>
        <button class="ghost" id="s-csv">⬇ Export invoices (CSV for CA / Excel)</button>
        <button class="ghost" id="s-sample">Reset to sample data</button>
        <button class="ghost danger" id="s-clear">Erase all data</button>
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
  const rows = [["Invoice","Client","Date","Due","Status","Place of supply","Taxable","GST","Total"]];
  state.invoices.forEach(i => { const t = totals(i); rows.push([i.number, clientOf(i).name, i.date, i.due, effStatus(i), i.placeOfSupply, (t.taxable/100).toFixed(2), (t.tax/100).toFixed(2), (t.grand/100).toFixed(2)]); });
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
