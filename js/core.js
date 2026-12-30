"use strict";
/* BillKhaata core — pure money / date / message logic.
   No DOM, no storage: the browser app (js/app.js) and the node tests
   (tests/math.test.js) both use this file. All money is integer paise. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BKCore = api;
})(typeof self !== "undefined" ? self : this, function () {

  const paise = rupees => Math.round((Number(rupees) || 0) * 100);
  const inr = p => "₹" + (p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const inr0 = p => "₹" + Math.round(p / 100).toLocaleString("en-IN");

  /* GST totals for one invoice. businessState decides CGST+SGST vs IGST. */
  function totals(inv, businessState) {
    let subtotal = 0, tax = 0;
    const lines = (inv.items || []).map(it => {
      const base = Math.round((Number(it.qty) || 0) * paise(it.rate));
      const lineTax = Math.round(base * (Number(it.gst) || 0) / 100 * (1 - (Number(inv.discountPct) || 0) / 100));
      subtotal += base; tax += lineTax;
      return { ...it, base, lineTax };
    });
    const discount = Math.round(subtotal * (Number(inv.discountPct) || 0) / 100);
    const taxable = subtotal - discount;
    const intra = !!(businessState && inv.placeOfSupply && businessState === inv.placeOfSupply);
    const cgst = intra ? Math.round(tax / 2) : 0, sgst = intra ? tax - cgst : 0, igst = intra ? 0 : tax;
    const raw = taxable + tax;
    const grand = Math.round(raw / 100) * 100; // round to nearest rupee
    return { lines, subtotal, discount, taxable, tax, cgst, sgst, igst, intra, roundOff: grand - raw, grand };
  }

  /* ---- partial payments ----
     An invoice may carry payments: [{id, date, amount (paise), note}]
     and a cached amountReceived (paise). Older saved data has neither:
     a paid invoice counts as fully received, anything else as zero. */
  function receivedOf(inv, grand) {
    if (Array.isArray(inv.payments) && inv.payments.length)
      return inv.payments.reduce((s, p) => s + (Math.round(Number(p.amount)) || 0), 0);
    if (typeof inv.amountReceived === "number" && inv.amountReceived > 0)
      return Math.round(inv.amountReceived);
    return inv.status === "paid" ? grand : 0;
  }
  const balanceOf = (inv, grand) => grand - receivedOf(inv, grand);
  const isPartial = (inv, grand) => { const r = receivedOf(inv, grand); return r > 0 && r < grand; };

  /* Effective status: paid > overdue > partial > stored status.
     A partially-paid invoice past its due date reports "overdue";
     isPartial() still flags it so the UI can show both badges. */
  function effStatus(inv, businessState, todayStr) {
    const grand = totals(inv, businessState).grand;
    const balance = balanceOf(inv, grand);
    if (inv.status !== "draft" && grand > 0 && balance <= 0) return "paid";
    if (inv.status === "paid") return "paid";
    if (inv.status === "sent" && inv.due && inv.due < todayStr) return "overdue";
    if (inv.status === "sent" && isPartial(inv, grand)) return "partial";
    return inv.status;
  }
  function matchesStatus(inv, chip, businessState, todayStr) {
    if (chip === "all") return true;
    if (chip === "partial") return isPartial(inv, totals(inv, businessState).grand) && inv.status !== "draft";
    return effStatus(inv, businessState, todayStr) === chip;
  }

  /* ---- dates ---- */
  function addDays(iso, n) {
    const d = new Date(iso + "T00:00:00");
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }
  /* Add calendar months, clamping the day to the target month's length:
     2027-01-31 + 1 month -> 2027-02-28; 2028-01-31 -> 2028-02-29. */
  function addMonths(iso, n) {
    if (!iso) return iso;
    const [y, m, d] = iso.split("-").map(Number);
    const target = new Date(Date.UTC(y, m - 1 + n, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    const day = Math.min(d, lastDay);
    const mm = String(target.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    return `${target.getUTCFullYear()}-${mm}-${dd}`;
  }
  /* Next month's copy of a recurring invoice (ids/number set by caller). */
  function nextRecurring(inv) {
    const copy = JSON.parse(JSON.stringify(inv));
    copy.date = addMonths(inv.date, 1);
    copy.due = inv.due ? addMonths(inv.due, 1) : addDays(copy.date, 14);
    copy.status = "draft";
    copy.payments = [];
    copy.amountReceived = 0;
    copy.recurring = true;
    return copy;
  }
  const recurringDueToGenerate = (inv, todayStr) =>
    !!(inv.recurring && inv.date && addMonths(inv.date, 1) <= todayStr);

  /* ---- payment links & reminders ---- */
  function upiLink(business, inv, amountPaise) {
    if (!business || !business.upi) return "";
    const amt = (amountPaise / 100).toFixed(2);
    return `upi://pay?pa=${encodeURIComponent(business.upi)}&pn=${encodeURIComponent(business.name)}&am=${amt}&cu=INR&tn=${encodeURIComponent("Invoice " + inv.number)}`;
  }
  /* Polite payment reminder. tone: "gentle" | "firm". */
  function reminderText(o) {
    const who = o.contactName || o.clientName || "there";
    const lines = [];
    if (o.tone === "firm") {
      lines.push(`Hello ${who}, this is a reminder that invoice ${o.invoiceNumber} from ${o.businessName} is still unpaid.`);
      lines.push(`Balance due: ${inr(o.balancePaise)}${o.dueLabel ? ` (due date was ${o.dueLabel})` : ""}.`);
      if (o.receivedPaise > 0) lines.push(`We have received ${inr(o.receivedPaise)} so far — thank you. The remaining balance is ${inr(o.balancePaise)}.`);
      lines.push("Please clear this at the earliest so we can keep work moving smoothly.");
    } else {
      lines.push(`Hello ${who}, hope you are doing well. A gentle reminder about invoice ${o.invoiceNumber} from ${o.businessName}.`);
      if (o.receivedPaise > 0) lines.push(`Thank you for the ${inr(o.receivedPaise)} already received. The remaining balance is ${inr(o.balancePaise)}${o.dueLabel ? `, due ${o.dueLabel}` : ""}.`);
      else lines.push(`The amount due is ${inr(o.balancePaise)}${o.dueLabel ? `, due ${o.dueLabel}` : ""}.`);
      lines.push("Whenever convenient, you can pay using the link below. Thank you!");
    }
    if (o.upi) lines.push(`Pay via UPI: ${o.upi}`);
    lines.push(`— ${o.businessName}`);
    return lines.join("\n");
  }
  /* WhatsApp share URL. Uses the client's number only when the user saved
     one on the client record; otherwise opens the share picker. */
  function whatsappUrl(phone, text) {
    const digits = String(phone || "").replace(/\D/g, "");
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }


  /* ---- v0.3.0: aging, expenses, search, email copy ---- */
  function daysBetween(a, b) { // b - a in whole days
    if (!a || !b) return 0;
    return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
  }
  /* Aging of money still owed. items: [{due, balance}] (paise).
     Buckets by days past due: current (not due), 1-30, 31-60, 61+. */
  function agingBuckets(items, todayStr) {
    const b = { current:{amount:0,count:0}, d1_30:{amount:0,count:0}, d31_60:{amount:0,count:0}, d61plus:{amount:0,count:0}, total:0, count:0 };
    (items || []).forEach(it => {
      const bal = Math.round(Number(it.balance)) || 0;
      if (bal <= 0) return;
      const overdue = it.due ? daysBetween(it.due, todayStr) : 0;
      const key = overdue <= 0 ? "current" : overdue <= 30 ? "d1_30" : overdue <= 60 ? "d31_60" : "d61plus";
      b[key].amount += bal; b[key].count += 1; b.total += bal; b.count += 1;
    });
    return b;
  }
  /* Expenses: [{date, category, amount (paise), note}].
     Profit here is cash profit: money collected minus money spent. */
  function expenseSummary(expenses, collectedPaise, monthKey) {
    const list = expenses || [];
    const total = list.reduce((s, e) => s + (Math.round(Number(e.amount)) || 0), 0);
    const monthTotal = monthKey
      ? list.filter(e => (e.date || "").startsWith(monthKey)).reduce((s, e) => s + (Math.round(Number(e.amount)) || 0), 0)
      : 0;
    const byCategory = {};
    list.forEach(e => { const c = e.category || "Other"; byCategory[c] = (byCategory[c] || 0) + (Math.round(Number(e.amount)) || 0); });
    return { total, monthTotal, count: list.length, byCategory,
             profit: (Math.round(Number(collectedPaise)) || 0) - total };
  }
  /* Global search across invoice number, client, item text, status and
     amount ("32500", "32,500", "₹32,500" all match a ₹32,500 invoice). */
  function searchMatches(query, fields) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return true;
    const hay = (fields || []).filter(Boolean).join(" ").toLowerCase();
    if (hay.includes(q)) return true;
    const qNum = q.replace(/[₹,\s]/g, "");
    if (/^\d+(\.\d+)?$/.test(qNum)) {
      const target = Math.round(parseFloat(qNum) * 100);
      return (fields || []).some(f => typeof f === "number" && Math.abs(f - target) < 100);
    }
    return q.split(/\s+/).every(w => hay.includes(w));
  }
  /* Email-ready invoice message: subject + body, balance-aware. */
  function invoiceEmailText(o) {
    const who = o.contactName || o.clientName || "there";
    const subject = `Invoice ${o.invoiceNumber} from ${o.businessName} — ${inr(o.balancePaise)} due${o.dueLabel ? " by " + o.dueLabel : ""}`;
    const lines = [
      `Hello ${who},`, "",
      `Please find invoice ${o.invoiceNumber} from ${o.businessName} (attached as PDF).`,
      `Invoice total: ${inr(o.totalPaise)}`
    ];
    if (o.receivedPaise > 0) lines.push(`Already received: ${inr(o.receivedPaise)} — thank you.`);
    lines.push(`Balance due: ${inr(o.balancePaise)}${o.dueLabel ? `, due ${o.dueLabel}` : ""}.`);
    if (o.upi) lines.push("", `Pay via UPI: ${o.upi}`);
    lines.push("", "If anything looks off, just reply to this email and I will fix it right away.",
               "", "Thank you for your business.", `— ${o.businessName}`);
    return { subject, body: lines.join("\n") };
  }

  return { paise, inr, inr0, totals, receivedOf, balanceOf, isPartial, effStatus,
           matchesStatus, addDays, addMonths, nextRecurring, recurringDueToGenerate,
           upiLink, reminderText, whatsappUrl, daysBetween, agingBuckets, expenseSummary, searchMatches, invoiceEmailText };
});
