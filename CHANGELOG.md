# Changelog

## 0.3.0 — 2026-12-30
- Complete design overhaul (see `docs/design.md`): design tokens on warm paper, hand-drawn inline SVG icon set, sidebar with icons/count badges/business identity, global search with live results, stat cards with month-over-month deltas + sparklines, SVG cash-flow chart (billed bars + collected line, gridlines, tooltips), follow-up rows with due chips, richer client cards, numbered editor sections, letterhead A4 invoice sheet with PAID stamp, polished modals/toasts/empty states, mobile bottom navigation, print stylesheet for invoice and statement.
- **Overdue aging buckets** on the dashboard: outstanding split into not due / 1–30 / 31–60 / 60+ days overdue (segmented bar + counts + amounts, biggest single balance called out).
- **Expense tracker**: log spends by category, this-month/total stats, category breakdown, cash profit kept (collected − expenses) on dashboard and Expenses view, expenses CSV export; included in JSON backup/restore.
- **Global search** across invoice number, client, contact, status, item text and amount (`32500` or `₹32,500`), with a results dropdown; Enter opens the filtered invoice list.
- **Client statement**: printable per-client account summary (billed / received / balance, copyable summary) from each client card.
- **Invoice email copy generator**: ready-to-send subject + body (balance-aware, UPI link) with copy and mailto actions in the editor.
- Pure logic for aging/expenses/search/email in `js/core.js`; tests grew 18 → 23 (`node tests/math.test.js`). Backward compatible with v0.1/v0.2 localStorage data (expenses default to empty).

## 0.2.0 — 2026-12-30
- Partial payments: record each amount received (date, amount, note) on an invoice; balance due computed in integer paise, *Partially paid* status in list/dashboard/filters, invoice preview shows Amount received + Balance due, and the UPI link / WhatsApp share ask only for the balance. Dashboard and client outstanding totals now use balance due. Backward compatible with v0.1.0 localStorage data (paid invoices count as fully received).
- Payment reminder generator: gentle/firm tone, message with client name, invoice number, balance, due date and UPI link; Copy button + WhatsApp send (client's saved number only if entered, otherwise share picker).
- Recurring invoices: mark an invoice recurring monthly; "Generate next" creates next month's draft (new number, dates +1 month with month-end clamp, e.g. Jan 31 → Feb 28, payments reset). Recurring badge in lists, due-to-generate hints on dashboard and invoice rows.
- Full UI/design polish on every section: design tokens, stat cards with accent bars, chart value labels, follow-up rows with Remind buttons, client cards with billed/outstanding, editor payments box, cleaner A4 sheet and print stylesheet, focus states, responsive breakpoints.
- Richer sample data (10 invoices, 5 clients, part-paid/overdue/recurring examples) and a new README preview artwork.
- Pure money/date logic extracted to `js/core.js`; `tests/math.test.js` covers GST, partial balance/status, recurring clamp, reminders and UPI links (`node tests/math.test.js`).
- CSV export gains Received, Balance due and Recurring columns.

## 0.1.0 — 2026-12-30
- Initial release: local-first GST invoice studio.
- Dashboard (billed / collected / outstanding / overdue, 6-month chart, follow-ups).
- Invoice editor with live A4 preview, CGST/SGST/IGST logic, discount, round-off, amount-in-words (lakh/crore).
- Clients with GSTIN/state, per-client outstanding balance.
- Print / Save PDF, UPI payment link, WhatsApp share.
- JSON backup/restore, CSV export, keyboard shortcuts, sample data.
- Agent Skills: invoice-gst-india, freelance-finance.
