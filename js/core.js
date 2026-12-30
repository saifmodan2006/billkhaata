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

  return { paise, inr, inr0, totals, receivedOf, balanceOf, isPartial, effStatus,
           matchesStatus, addDays, addMonths, nextRecurring, recurringDueToGenerate,
           upiLink, reminderText, whatsappUrl };
});
