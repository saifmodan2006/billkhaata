# BillKhaata

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-v0.4.0-blue.svg)](CHANGELOG.md)
[![Live demo](https://img.shields.io/badge/demo-live-brightgreen.svg)](https://saifmodan2006.github.io/billkhaata/)
[![No dependencies](https://img.shields.io/badge/dependencies-none-orange.svg)](#quick-start)

**GST invoices in your browser. No subscription, no sign-up, no upload.**

### ▶ [Try it live — saifmodan2006.github.io/billkhaata](https://saifmodan2006.github.io/billkhaata/)

No account needed; the demo data is sample data, and anything you type stays in your own browser.

*Khaata* is the ledger book every Indian shopkeeper trusts. BillKhaata is that book, rebuilt for freelancers and small businesses who bill clients every week: create a proper GST tax invoice in a minute — with a **scannable UPI QR for the exact balance due** printed on it — save it as PDF, share it on WhatsApp, and see exactly who has paid and who is overdue. One static page, works offline, your data never leaves your browser.

![BillKhaata dashboard preview](docs/preview.svg)

*Design system and the principles behind the UI: [`docs/design.md`](docs/design.md).*

## Why I built this

> **"I refuse to pay rent every month just to send a bill. A khaata book never charged anyone a subscription — so I built one that doesn't charge me either."**
> — Saif Modan, the builder

Here is the grudge, plainly. GST billing tools are genuinely good software, and if you run inventory, godowns and e-invoicing you should probably pay for one. But for a freelancer or a small studio sending a handful of invoices a week, the pricing model stings:

- **[myBillBook](https://mybillbook.in/pricing-plans)** — the Plus plan is **₹291/month** (list price ₹403/month shown struck through) for **1 business**, 1 user + 1 CA, with custom themes listed as a plan feature. Want a second business? That is the Pro Max tier, which **starts at ₹570/month** for 2 businesses.
- **[Zoho Books](https://www.zoho.com/in/books/pricing)** — the Standard plan is **₹749 per organisation/month billed annually**, prices exclusive of local taxes. To be fair, Zoho also has a real free plan (1 user + 1 accountant, up to 1,000 invoices a year) — but it is still an account, on their cloud, with their limits.

*(Prices checked on the official pricing pages on 31 December 2026. Prices change — the links above are the source of truth.)*

So instead of paying monthly to print a document, I built BillKhaata: unlimited invoices, unlimited businesses, invoice themes, UPI QR codes, CSV import and GSTR-1 style export — free, open source, local-first. If it saves you a subscription, it has done its job.

**Full disclosure — AI helped write this.** I built BillKhaata with **Muse, Meta's AI assistant, under my direction**: I decided what it should do and what it should refuse to do (no account, no upload, no subscription), and Muse wrote the code with me, including the original QR encoder in [`js/qr.js`](js/qr.js). Everything is tested (`node tests/math.test.js`, 32 checks) and the code is right here to read.

### Honest comparison

| | **BillKhaata** | myBillBook Plus | Zoho Books Standard |
|---|---|---|---|
| Price | **Free, MIT open source** | ₹291/month | ₹749/org/month billed annually, excl. taxes |
| Businesses included | As many as your browser holds | 1 (2 businesses = Pro Max, from ₹570/month) | Per organisation |
| Invoice limit | None | — | 5,000/year |
| Invoice themes | 3, included | Custom themes (plan feature) | Included |
| UPI QR on invoice | Yes — exact balance due | — | Online payments |
| Account / sign-up | None | Required | Required |
| Where your data lives | Your browser only | Their cloud | Their cloud |
| CSV import / GSTR-1 style export | Yes / Yes | Yes / Yes | Yes / GST reports & filing |
| Inventory, e-invoicing, POS, multi-user | **No — use a paid tool** | Yes, on higher tiers | Yes |

*Comparison based on the official pricing pages linked above, checked 31 December 2026. "—" means not stated on the pricing page checked, not "doesn't exist". If you need inventory, e-way bills, e-invoicing (IRN) or a team login, pay for the real thing — BillKhaata is for billing, tracking who paid, and getting paid faster.*

## The drawbacks this solves

- **Subscription rent for simple billing.** ₹291–₹749/month forever to print a document you could make in a spreadsheet. BillKhaata is free, open source (MIT), with **no invoice limits and no business limits**.
- **Your financial data on someone else's cloud.** Client names, GSTINs, bank details and rates sit on a vendor's server. BillKhaata is **local-first**: everything lives in your browser's localStorage, nothing is uploaded, there is no account.
- **Western tools that don't understand India.** GSTIN, place of supply, CGST/SGST vs IGST split, HSN/SAC codes, amount-in-words in lakh/crore, UPI QR + payment links, WhatsApp sharing — built in from the start, not bolted on.
- **Heavy software for a light job.** No Docker, no PHP server, no install. One HTML page. Open it, bill, close it.

## Features

- **Scannable UPI QR on every invoice** — a real QR code (original encoder in [`js/qr.js`](js/qr.js), no library) encoding `upi://pay?…` for the **exact balance due**, printed on the invoice and the client statement. Client scans, amount and invoice number are filled in.
- **3 invoice themes** — Ledger green, Ink minimal, Royal indigo. Pick per invoice in the editor, set a default per business; the printed PDF matches the preview.
- **Multiple businesses** — each with its own letterhead, GSTIN, UPI ID, clients, invoices and expenses. Switch from the top bar or Settings; no plan upgrade, no per-business fee.
- **CSV import** — bring clients and past invoices from Excel or another billing tool (template included, duplicates skipped, unknown clients created, paid invoices keep their payment trail).
- **GSTR-1 style export + HSN/SAC summary** — rate-wise rows with recipient GSTIN, place-of-supply state codes and CGST/SGST/IGST split, ready to hand your CA.
- **Dashboard** — total billed, collected, outstanding (real balance due) and overdue with month-over-month deltas and sparklines, a billed-vs-collected cash-flow chart, follow-up list with one-click reminders, and **overdue aging buckets** (not due / 1–30 / 31–60 / 60+ days) so you know who to chase hardest
- **Expense tracker** — log software, hosting, contractor help and more by category; see this month's spend, category breakdown and **cash profit kept** (collected − expenses); expenses CSV export, included in JSON backup
- **Global search** — one box finds invoices by number, client, status, item text or amount (type `32500` or `₹32,500`), plus clients, with a live results dropdown
- **Client statements** — printable per-client account summary (billed / received / balance payable, with UPI QR) from any client card
- **Invoice email copy** — a ready-to-send subject + body for any invoice (balance-aware, with UPI link); copy it or open your mail app
- **Partial payments** — record every advance/part-payment (date, amount, note); the invoice shows **Amount received** and **Balance due**, status becomes *Partially paid*, and outstanding totals everywhere use the balance, not the full amount
- **Payment reminder generator** — for any unpaid invoice, a polite ready-to-send message (gentle or firm tone) with client name, invoice number, balance due, due date and UPI link; copy it or send on WhatsApp (uses the client's saved number only if you entered one)
- **Recurring invoices** — mark a retainer invoice *Recurring monthly*, then **Generate next** creates next month's invoice (new number, dates +1 month with month-end clamping, same client/items, fresh draft); the dashboard flags retainers due to generate
- **Invoice editor with live A4 preview** — line items with HSN/SAC, quantity, rate and GST slab (0/5/12/18/28%)
- **Correct GST math** — intra-state CGST + SGST, inter-state IGST, decided by place of supply; discount, round-off, integer-paise arithmetic (no float errors), covered by `node tests/math.test.js`
- **Amount in words** in the Indian system (thousand / lakh / crore) — of the balance due on part-paid invoices
- **Print / Save PDF** with a clean print stylesheet
- **UPI payment link** generated per invoice (`upi://pay?…`) — always for the **balance due**, so a client who paid an advance is never asked for the full amount again
- **WhatsApp share** — prefilled message with invoice number, amount/balance, due date and UPI link
- **Clients** — saved once with GSTIN/state, reused everywhere; per-client billed vs outstanding, statement, one-tap new invoice
- **Status tracking** — draft / sent / partially paid / paid, overdue detected automatically from due date
- **Search, filter, sort** invoices (including a *Partially paid* filter); duplicate any invoice
- **Backup & restore** (JSON, all businesses), **CSV export** for your CA / Excel / GSTR working
- **Keyboard shortcuts** — `N` new invoice, `/` search, `Ctrl+S` save
- Realistic sample data on first load (part-paid, overdue, recurring and expense examples included) so you can see it working immediately
- **Mobile-friendly** — bottom navigation with a raised new-invoice button; works from phone to desktop

## Quick start

**[Open the live demo](https://saifmodan2006.github.io/billkhaata/)** — that is the whole install.

Or run your own copy. No build step, no dependencies:

```bash
git clone https://github.com/saifmodan2006/billkhaata.git
cd billkhaata
# open index.html in your browser, or serve it:
python3 -m http.server 8000
# → http://localhost:8000
```

**First steps:** open *Business settings*, add your business name, state, GSTIN and UPI ID. Then press `N`, pick a client, add items, Save, and Print / Save PDF — the UPI QR is already on the invoice.

**Tests:** `node tests/math.test.js` — 32 checks covering GST math, partial payments, recurring dates, the QR encoder, CSV import mapping and GSTR export.

## Agent Skills included

Two original [Agent Skills](skills/) for coding assistants, in the open `SKILL.md` format:

- [`invoice-gst-india`](skills/invoice-gst-india/SKILL.md) — GST invoice rules, CGST/SGST/IGST logic, UPI links, compliance checklist
- [`freelance-finance`](skills/freelance-finance/SKILL.md) — pricing, payment terms, follow-ups and cash-flow habits for freelancers

More skills live in the companion project [Sketchlane Studio](https://github.com/saifmodan2006/sketchlane-studio).

## Roadmap

- [ ] Quotations / estimates that convert to invoices
- [x] Recurring invoices + payment reminders (v0.2.0)
- [x] UPI QR, invoice themes, multi-business, CSV import, GSTR-1 export (v0.4.0)
- [ ] Credit notes
- [ ] Multi-currency invoices for foreign clients
- [ ] PWA install + offline cache

## Contributing

Issues and pull requests welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Please keep it dependency-free and local-first.

## License

[MIT](LICENSE) © 2026 Saif Modan

Built by **Saif Modan**, Full Stack AI Engineer — [devbysaif.in](https://devbysaif.in) · saifmodan000@gmail.com

> BillKhaata helps you create GST invoices; it is not accounting or tax advice. For filing (GSTR-1/3B, e-invoicing IRN), work with your CA.
