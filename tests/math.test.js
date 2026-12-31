"use strict";
/* BillKhaata math tests — run with: node tests/math.test.js
   Covers GST (unchanged since v0.1.0), partial payments / balance due,
   status logic, recurring month-end clamp, reminder + UPI helpers. */
const assert = require("node:assert");
const BK = require("../js/core.js");
const BKQR = require("../js/qr.js");

let passed = 0;
function check(name, fn) { fn(); passed++; console.log("  ok -", name); }

const inv = (over = {}) => ({
  number: "INV-1", date: "2026-12-01", due: "2026-12-15",
  placeOfSupply: "Gujarat", status: "sent", discountPct: 0,
  items: [{ desc: "Service", sac: "998314", qty: 1, rate: 10000, gst: 18 }],
  ...over
});

console.log("GST math (integer paise)");
check("intra-state: CGST+SGST split, grand total", () => {
  const t = BK.totals(inv(), "Gujarat");
  assert.strictEqual(t.subtotal, 1000000);      // ₹10,000
  assert.strictEqual(t.tax, 180000);            // 18%
  assert.strictEqual(t.cgst + t.sgst, t.tax);
  assert.strictEqual(t.igst, 0);
  assert.strictEqual(t.grand, 1180000);         // ₹11,800
});
check("inter-state: full IGST, no CGST/SGST", () => {
  const t = BK.totals(inv({ placeOfSupply: "Maharashtra" }), "Gujarat");
  assert.strictEqual(t.igst, 180000);
  assert.strictEqual(t.cgst, 0); assert.strictEqual(t.sgst, 0);
  assert.strictEqual(t.grand, 1180000);
});
check("discount reduces taxable value and tax", () => {
  const t = BK.totals(inv({ discountPct: 10 }), "Gujarat");
  assert.strictEqual(t.discount, 100000);
  assert.strictEqual(t.taxable, 900000);
  assert.strictEqual(t.tax, 162000);
  assert.strictEqual(t.grand, 1062000);
});
check("odd paise: CGST/SGST halves still sum to tax, grand rounds to rupee", () => {
  const t = BK.totals(inv({ items: [{ desc: "x", sac: "", qty: 3, rate: 333.33, gst: 18 }] }), "Gujarat");
  assert.strictEqual(t.cgst + t.sgst, t.tax);
  assert.strictEqual(t.grand % 100, 0);
  assert.strictEqual(t.grand - t.roundOff, t.taxable + t.tax);
});
check("multi-line mixed GST slabs", () => {
  const t = BK.totals(inv({ items: [
    { desc: "a", sac: "", qty: 2, rate: 5000, gst: 18 },
    { desc: "b", sac: "", qty: 1, rate: 2000, gst: 5 }
  ] }), "Gujarat");
  assert.strictEqual(t.subtotal, 1200000);
  assert.strictEqual(t.tax, 180000 + 10000);
  assert.strictEqual(t.grand, 1390000);
});

console.log("Partial payments & balance due");
check("legacy invoice (no payments field): sent = 0 received, paid = full", () => {
  const g = BK.totals(inv(), "Gujarat").grand;
  assert.strictEqual(BK.receivedOf(inv(), g), 0);
  assert.strictEqual(BK.balanceOf(inv(), g), g);
  assert.strictEqual(BK.receivedOf(inv({ status: "paid" }), g), g);
  assert.strictEqual(BK.balanceOf(inv({ status: "paid" }), g), 0);
});
check("payments list sums; balance = grand - received", () => {
  const i = inv({ payments: [
    { id: "a", date: "2026-12-05", amount: 500000, note: "advance" },
    { id: "b", date: "2026-12-10", amount: 300000, note: "" }
  ] });
  const g = BK.totals(i, "Gujarat").grand;
  assert.strictEqual(BK.receivedOf(i, g), 800000);
  assert.strictEqual(BK.balanceOf(i, g), 380000);
  assert.strictEqual(BK.isPartial(i, g), true);
});
check("amountReceived cache honoured when no payments list", () => {
  const i = inv({ amountReceived: 1180000 });
  assert.strictEqual(BK.balanceOf(i, 1180000), 0);
});
check("status: partial when some paid, paid when balance hits zero", () => {
  const partial = inv({ payments: [{ id: "a", date: "2026-12-05", amount: 500000, note: "" }] });
  assert.strictEqual(BK.effStatus(partial, "Gujarat", "2026-12-10"), "partial");
  const done = inv({ payments: [{ id: "a", date: "2026-12-05", amount: 1180000, note: "" }] });
  assert.strictEqual(BK.effStatus(done, "Gujarat", "2026-12-10"), "paid");
  const over = inv({ payments: [{ id: "a", date: "2026-12-05", amount: 1200000, note: "" }] });
  assert.strictEqual(BK.effStatus(over, "Gujarat", "2026-12-10"), "paid");
  assert.ok(BK.balanceOf(over, 1180000) <= 0);
});
check("status: overdue beats partial after due date; partial filter still matches", () => {
  const i = inv({ payments: [{ id: "a", date: "2026-12-05", amount: 500000, note: "" }] });
  assert.strictEqual(BK.effStatus(i, "Gujarat", "2026-12-20"), "overdue");
  assert.strictEqual(BK.matchesStatus(i, "partial", "Gujarat", "2026-12-20"), true);
  assert.strictEqual(BK.matchesStatus(i, "overdue", "Gujarat", "2026-12-20"), true);
  assert.strictEqual(BK.matchesStatus(i, "paid", "Gujarat", "2026-12-20"), false);
});
check("draft with a payment is not 'partial' in filters", () => {
  const i = inv({ status: "draft", payments: [{ id: "a", date: "2026-12-05", amount: 100, note: "" }] });
  assert.strictEqual(BK.matchesStatus(i, "partial", "Gujarat", "2026-12-10"), false);
});

console.log("Recurring invoices");
check("addMonths clamps month-end (Jan 31 -> Feb 28, leap year Feb 29)", () => {
  assert.strictEqual(BK.addMonths("2027-01-31", 1), "2027-02-28");
  assert.strictEqual(BK.addMonths("2028-01-31", 1), "2028-02-29");
  assert.strictEqual(BK.addMonths("2026-12-15", 1), "2027-01-15");
  assert.strictEqual(BK.addMonths("2026-10-31", 1), "2026-11-30");
  assert.strictEqual(BK.addMonths("2026-03-31", -1), "2026-02-28");
});
check("nextRecurring: dates +1 month, draft, payments reset, items kept", () => {
  const i = inv({ recurring: true, date: "2027-01-31", due: "2027-02-14",
    payments: [{ id: "a", date: "2027-02-01", amount: 1180000, note: "" }], amountReceived: 1180000 });
  const n = BK.nextRecurring(i);
  assert.strictEqual(n.date, "2027-02-28");
  assert.strictEqual(n.due, "2027-03-14");
  assert.strictEqual(n.status, "draft");
  assert.deepStrictEqual(n.payments, []);
  assert.strictEqual(n.amountReceived, 0);
  assert.strictEqual(n.recurring, true);
  assert.deepStrictEqual(n.items, i.items);
  assert.strictEqual(BK.totals(n, "Gujarat").grand, BK.totals(i, "Gujarat").grand);
});
check("recurringDueToGenerate hint logic", () => {
  const i = inv({ recurring: true, date: "2026-11-30" });
  assert.strictEqual(BK.recurringDueToGenerate(i, "2026-12-29"), false);
  assert.strictEqual(BK.recurringDueToGenerate(i, "2026-12-30"), true);
  assert.strictEqual(BK.recurringDueToGenerate(inv({ date: "2026-11-30" }), "2027-06-01"), false);
});

console.log("Reminders & UPI");
check("UPI link carries the balance due, not the full total", () => {
  const link = BK.upiLink({ upi: "studio@okbank", name: "My Studio" }, inv(), 380000);
  assert.ok(link.startsWith("upi://pay?pa=studio%40okbank"));
  assert.ok(link.includes("am=3800.00"));
  assert.ok(link.includes("tn=Invoice%20INV-1"));
  assert.strictEqual(BK.upiLink({ upi: "", name: "x" }, inv(), 100), "");
});
check("gentle reminder mentions client, invoice, balance, due date, UPI", () => {
  const text = BK.reminderText({ tone: "gentle", clientName: "Sharma Textiles", contactName: "Priya",
    invoiceNumber: "INV-102", balancePaise: 380000, receivedPaise: 800000,
    dueLabel: "15 Dec 2026", upi: "upi://pay?x", businessName: "My Studio" });
  for (const s of ["Priya", "INV-102", "₹3,800.00", "₹8,000.00", "15 Dec 2026", "upi://pay?x", "My Studio"])
    assert.ok(text.includes(s), "missing: " + s);
});
check("firm reminder is firmer and still polite", () => {
  const text = BK.reminderText({ tone: "firm", clientName: "Acme", invoiceNumber: "INV-9",
    balancePaise: 100000, receivedPaise: 0, dueLabel: "1 Dec 2026", upi: "", businessName: "My Studio" });
  assert.ok(text.includes("still unpaid") && text.includes("₹1,000.00"));
});
check("WhatsApp URL uses client number only when saved", () => {
  assert.ok(BK.whatsappUrl("", "hi there").startsWith("https://wa.me/?text=hi%20there"));
  assert.ok(BK.whatsappUrl("+91 98765 43210", "hi").startsWith("https://wa.me/919876543210?text=hi"));
});


console.log("Aging buckets (v0.3.0)");
check("aging: current / 1-30 / 31-60 / 60+ split by days past due", () => {
  const a = BK.agingBuckets([
    { due: "2027-01-10", balance: 100000 },  // not due
    { due: "2026-12-20", balance: 200000 },  // 11d overdue
    { due: "2026-11-15", balance: 300000 },  // 46d
    { due: "2026-09-01", balance: 400000 },  // 121d
    { due: "2026-09-01", balance: 0 },       // paid: ignored
    { due: "2026-09-01", balance: -500 }     // overpaid: ignored
  ], "2026-12-31");
  assert.strictEqual(a.current.amount, 100000);
  assert.strictEqual(a.d1_30.amount, 200000);
  assert.strictEqual(a.d31_60.amount, 300000);
  assert.strictEqual(a.d61plus.amount, 400000);
  assert.strictEqual(a.total, 1000000);
  assert.strictEqual(a.count, 4);
});
check("aging boundaries: due today is current, 30d in first bucket, 31d in second, 61d in last", () => {
  const a = BK.agingBuckets([
    { due: "2026-12-31", balance: 100 }, { due: "2026-12-01", balance: 100 },
    { due: "2026-11-30", balance: 100 }, { due: "2026-10-31", balance: 100 }
  ], "2026-12-31");
  assert.strictEqual(a.current.count, 1);
  assert.strictEqual(a.d1_30.count, 1);
  assert.strictEqual(a.d31_60.count, 1);
  assert.strictEqual(a.d61plus.count, 1);
  assert.strictEqual(BK.daysBetween("2026-12-01", "2026-12-31"), 30);
});

console.log("Expenses & profit (v0.3.0)");
check("expense summary: totals, month, categories, cash profit in paise", () => {
  const s = BK.expenseSummary([
    { date: "2026-12-05", category: "Software & tools", amount: 149900 },
    { date: "2026-12-20", category: "Travel", amount: 180000 },
    { date: "2026-11-11", category: "Software & tools", amount: 149900 }
  ], 10000000, "2026-12");
  assert.strictEqual(s.total, 479800);
  assert.strictEqual(s.monthTotal, 329900);
  assert.strictEqual(s.count, 3);
  assert.strictEqual(s.byCategory["Software & tools"], 299800);
  assert.strictEqual(s.profit, 10000000 - 479800);
  assert.strictEqual(BK.expenseSummary([], 500000, "2026-12").profit, 500000);
  assert.strictEqual(BK.expenseSummary(null, 0).total, 0);
});

console.log("Global search & email copy (v0.3.0)");
check("search matches name, multi-word, status and amounts in any format", () => {
  const fields = ["INV-109", "Northwind Retail", "Alex Morgan", "Partially paid", "Website design", 7286500, 3286500];
  assert.ok(BK.searchMatches("northwind", fields));
  assert.ok(BK.searchMatches("inv-109", fields));
  assert.ok(BK.searchMatches("partially paid", fields));
  assert.ok(BK.searchMatches("website design", fields));
  assert.ok(BK.searchMatches("72865", fields));
  assert.ok(BK.searchMatches("₹72,865", fields));
  assert.ok(BK.searchMatches("32865", fields)); // balance amount too
  assert.ok(!BK.searchMatches("cafe aroma", fields));
  assert.ok(!BK.searchMatches("99999", fields));
  assert.ok(BK.searchMatches("", fields));
});
check("invoice email: subject + body carry total, received, balance, UPI", () => {
  const e = BK.invoiceEmailText({ clientName: "Northwind Retail", contactName: "Alex",
    invoiceNumber: "INV-109", totalPaise: 7286500, receivedPaise: 4000000,
    balancePaise: 3286500, dueLabel: "1 Jan 2027", upi: "upi://pay?x", businessName: "My Studio" });
  assert.ok(e.subject.includes("INV-109") && e.subject.includes("₹32,865.00"));
  for (const s of ["Alex", "₹72,865.00", "₹40,000.00", "₹32,865.00", "upi://pay?x", "My Studio"])
    assert.ok(e.body.includes(s), "missing: " + s);
  const fresh = BK.invoiceEmailText({ clientName: "Cafe Aroma", invoiceNumber: "INV-1",
    totalPaise: 100000, receivedPaise: 0, balancePaise: 100000, dueLabel: "", upi: "", businessName: "S" });
  assert.ok(!fresh.body.includes("Already received"));
});


console.log("UPI QR encoder (v0.4.0, js/qr.js)");
check("format + version BCH bits match the QR specification tables", () => {
  const I = BKQR._internals;
  // ECC level M, mask 0 -> 101010000010010; version 7 -> 000111110010010100
  assert.strictEqual(I.formatBits(0).toString(2).padStart(15, "0"), "101010000010010");
  assert.strictEqual(I.versionBits(7).toString(2).padStart(18, "0"), "000111110010010100");
});
check("Reed-Solomon: data+ECC polynomial has zero syndromes", () => {
  const I = BKQR._internals;
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;
  const data = I.dataCodewords([...Buffer.from("upi://pay?pa=a@okbank&am=10.00")], 4);
  const [ecPerBlock, sizes] = I.BLOCKS_M[4];
  let off = 0;
  for (const size of sizes) {
    const block = data.slice(off, off + size); off += size;
    const codewords = [...block, ...I.rsEncode(block, ecPerBlock)];
    for (let i = 0; i < ecPerBlock; i++) {
      let acc = 0;
      for (const c of codewords) acc = mul(acc, EXP[i]) ^ c;
      assert.strictEqual(acc, 0, "syndrome " + i);
    }
  }
});
check("UPI payload encodes at a sane version; structure is well-formed", () => {
  const payload = BK.upiLink({ upi: "yourstudio@okbank", name: "Aarav Design Studio" },
    { number: "INV-109" }, 3286500);
  const qr = BKQR.encode(payload);
  assert.ok(qr && qr.version >= 5 && qr.version <= 8, "version " + (qr && qr.version));
  assert.strictEqual(qr.size, qr.version * 4 + 17);
  const m = qr.modules;
  // finder pattern corners + timing + dark module
  assert.ok(m[0][0] && m[0][6] && m[6][0] && m[3][3] && !m[1][1]);
  assert.ok(m[0][qr.size - 1] && m[qr.size - 1][0]);
  assert.ok(m[6][8] && !m[6][9]);                 // timing alternates
  assert.ok(m[qr.size - 8][8]);                   // dark module
  assert.ok(BKQR.svg(payload).startsWith("<svg"));
});
check("capacity: 213 bytes fits version 10-M, longer returns null", () => {
  assert.strictEqual(BKQR.encode("x".repeat(213)).version, 10);
  assert.strictEqual(BKQR.encode("x".repeat(214)), null);
  assert.strictEqual(BKQR.svg("x".repeat(300)), "");
});

console.log("CSV import (v0.4.0)");
check("parser: quoted commas, escaped quotes, CRLF, BOM", () => {
  const { headers, rows } = BK.parseCsv(
    '\uFEFFname,address,note\r\n"Sharma, Textiles","Surat, Gujarat","said ""hi"""\r\nCafe Aroma,Ahmedabad,\r\n');
  assert.deepStrictEqual(headers, ["name", "address", "note"]);
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0].name, "Sharma, Textiles");
  assert.strictEqual(rows[0].note, 'said "hi"');
});
check("client row mapping accepts export header spellings", () => {
  const { rows } = BK.parseCsv("Client Name,Email,WhatsApp,GSTIN,State\nNorthwind Retail,alex@example.com,919999999999,27abcde1234f1z5,Maharashtra");
  const c = BK.clientFromCsvRow(rows[0]);
  assert.strictEqual(c.name, "Northwind Retail");
  assert.strictEqual(c.phone, "919999999999");
  assert.strictEqual(c.gstin, "27ABCDE1234F1Z5");
  assert.strictEqual(BK.clientFromCsvRow({ email: "x@y.z" }), null);
});
check("invoice row mapping: dates, amount-as-rate, status", () => {
  const { rows } = BK.parseCsv(
    "invoice number,client,date,due date,description,qty,rate,gst %,status\n" +
    "INV-201,Sharma Textiles,01/12/2026,15-12-2026,Website design,2,22500,18,Paid\n" +
    ",Cafe Aroma,2026-12-02,,Creatives,,12000,,sent");
  const a = BK.invoiceFromCsvRow(rows[0]);
  assert.strictEqual(a.number, "INV-201");
  assert.strictEqual(a.date, "2026-12-01");
  assert.strictEqual(a.due, "2026-12-15");
  assert.strictEqual(a.status, "paid");
  assert.strictEqual(a.items[0].rate, 22500);
  assert.strictEqual(a.items[0].gst, 18);
  const b = BK.invoiceFromCsvRow(rows[1]);
  assert.strictEqual(b.items[0].qty, 1);
  assert.strictEqual(b.items[0].gst, 0);
  assert.strictEqual(BK.parseCsvDate("31/02/2026"), "2026-02-31"); // shape only; calendar validity is the importer's data
  assert.strictEqual(BK.parseCsvDate("not a date"), "");
});

console.log("GSTR-1 / HSN export (v0.4.0)");
check("gstr1Rows: B2B GSTIN, place-of-supply code, CGST/SGST vs IGST, drafts out", () => {
  const clients = { c1: { name: "Sharma Textiles", gstin: "24ABCDE1234F1Z5" },
                    c2: { name: "Northwind Retail", gstin: "" } };
  const invoices = [
    { ...inv(), clientId: "c1" },                                            // intra Gujarat
    { ...inv({ number: "INV-2", placeOfSupply: "Maharashtra" }), clientId: "c2" }, // inter
    { ...inv({ number: "INV-3", status: "draft" }), clientId: "c1" }
  ];
  const rows = BK.gstr1Rows(invoices, clients, "Gujarat");
  assert.strictEqual(rows.length, 3); // header + 2
  assert.strictEqual(rows[1][0], "24ABCDE1234F1Z5");
  assert.strictEqual(rows[1][3], "01-Dec-2026");
  assert.strictEqual(rows[1][5], "24-Gujarat");
  assert.strictEqual(rows[1][9], "10000.00");  // taxable
  assert.strictEqual(rows[1][10], "900.00");   // CGST
  assert.strictEqual(rows[1][11], "900.00");   // SGST
  assert.strictEqual(rows[1][12], "0.00");     // IGST
  assert.strictEqual(rows[2][5], "27-Maharashtra");
  assert.strictEqual(rows[2][12], "1800.00");  // IGST
  assert.strictEqual(BK.placeOfSupplyLabel("Outside India"), "Outside India");
});
check("hsnSummaryRows groups by SAC + rate with tax split", () => {
  const invoices = [
    { ...inv(), clientId: "c1" },
    { ...inv({ number: "INV-2", placeOfSupply: "Maharashtra" }), clientId: "c2" }
  ];
  const rows = BK.hsnSummaryRows(invoices, "Gujarat");
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[1][0], "998314");
  assert.strictEqual(rows[1][3], 2);           // total quantity
  assert.strictEqual(rows[1][6], "20000.00");  // taxable
  assert.strictEqual(rows[1][7], "900.00");    // CGST (intra only)
  assert.strictEqual(rows[1][9], "1800.00");   // IGST (inter only)
  assert.ok(BK.toCsv(rows).includes('"998314"'));
});

console.log(`\nAll ${passed} checks passed.`);
