# BillKhaata design system (v0.3.0)

BillKhaata's interface was rebuilt in v0.3.0 after studying how mature
fintech and accounting products (Stripe, Razorpay, Zoho Books, Linear)
make financial data feel calm and trustworthy. Only general principles
were taken from that research — every layout, colour, icon and line of
code here is original to BillKhaata.

## Principles applied

1. **Answer three questions at a glance.** What came in, what is still
   owed, and what should I do next. The dashboard leads with billed /
   collected / outstanding / overdue, then cash flow, then a follow-up
   list whose primary action (Remind) is one tap away.
2. **Hierarchy from type and spacing, colour for status only.** Ink on
   warm paper; green means action/paid, marigold means waiting, red
   means overdue. Decoration never competes with a number.
3. **Every metric carries context.** Stat cards show month-over-month
   delta pills, a 6-month sparkline, collection rate and "oldest invoice
   is N days late" — a bare total is never left to interpret itself.
4. **Navigation maps to jobs, not data.** Dashboard, Invoices, Clients,
   Expenses, Settings — each with an icon, an active state, and a count
   badge where a number demands attention (open invoices).
5. **Search spans everything.** One box finds invoices by number, client,
   status, item text or amount (`32500`, `₹32,500` both work), plus
   clients — the user never has to know which section an item lives in.
6. **Numbers line up.** Tabular numerals everywhere money appears;
   amounts right-aligned; balances shown as a sub-line, not a new column.
7. **Empty states teach.** Every empty list explains what belongs there
   and offers the action that fills it.
8. **The invoice is a document, not a web page.** The A4 sheet has a
   letterhead band, business mark, billed-to block, dark table header,
   a totals block with the grand total emphasised, amount-in-words, a
   UPI pay card, a PAID stamp when settled, and a clean print stylesheet.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--ink` | `#14201a` | primary text |
| `--muted` | `#61736a` | secondary text |
| `--bg` | `#f3f2ec` | warm paper app background |
| `--green-deep` / `--green-ink` | `#0c3b2e` / `#082a20` | sidebar, sheet header |
| `--green` | `#0b6b4f` | primary actions, paid |
| `--gold` | `#f0bc4a` | active nav, waiting, accents |
| `--red` | `#b3261e` | overdue, destructive |
| `--line` | `#e3e8df` | hairline borders |
| radius | 16px cards, 11px controls | |
| shadow | two soft layers, green-tinted | |

Typography: system stack (Inter when available), tight letter-spacing on
headings, uppercase micro-labels for section eyebrows, tabular numerals
for all money.

Icons: a single hand-drawn inline-SVG set (1.9px stroke, round caps) —
dashboard grid, invoice, clients, wallet, settings sliders, status icons.
No emoji, no icon font, no CDN.

## Layout

- **Sidebar** (262px): brand mark, job-based nav with icons + count
  badges, primary "New invoice" action, privacy note, business identity
  card (initial avatar, name, state/GSTIN status), version footer.
- **Topbar**: page title + one-line job description, global search with
  live results dropdown, Export CSV / Backup.
- **Dashboard**: 4 stat cards → cash-flow chart (SVG bars + collected
  line, gridlines, axis values, hover tooltips) beside follow-ups →
  aging buckets (segmented bar + rows) beside money-kept/profit →
  recent invoices table.
- **Tables**: client avatar + name, due-date chips ("26d overdue",
  "Due in 2d"), status pills with dots, balance sub-lines, compact
  actions with the primary action filled.
- **Editor**: three numbered sections (Who & when → Items & GST →
  Payments received) beside a sticky A4 preview.
- **Mobile**: sidebar collapses to a brand bar; a fixed bottom nav with
  a raised centre "new invoice" button takes over.

## Accessibility & print

Visible focus rings on every control, AA-contrast text, `aria-label`s on
icon/search controls, status conveyed by text + dot (never colour
alone). Print stylesheet outputs only the invoice (or client statement)
sheet at A4 with colours preserved.
