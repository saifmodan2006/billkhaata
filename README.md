# BillKhaata

**GST invoices in your browser. No subscription, no sign-up, no upload.**

*Khaata* is the ledger book every Indian shopkeeper trusts. BillKhaata is that book, rebuilt for freelancers and small businesses who bill clients every week: create a proper GST tax invoice in a minute, print or save it as PDF, share it on WhatsApp with a UPI payment link, and see exactly who has paid and who is overdue — all from one static page that works offline.

![BillKhaata preview](docs/preview.svg)

## The drawbacks this solves

- **Subscription rent for simple billing.** Invoice tools charge ₹300–₹1,250/month forever to print a document you could make in a spreadsheet. BillKhaata is free, open source (MIT), with **no invoice limits**.
- **Your financial data on someone else's cloud.** Client names, GSTINs, bank details and rates sit on a vendor's server. BillKhaata is **local-first**: everything lives in your browser's localStorage, nothing is uploaded, there is no account.
- **Western tools that don't understand India.** GSTIN, place of supply, CGST/SGST vs IGST split, HSN/SAC codes, amount-in-words in lakh/crore, UPI payment links, WhatsApp sharing — built in from the start, not bolted on.
- **Heavy software for a light job.** No Docker, no PHP server, no install. One HTML page. Open it, bill, close it.

## Features

- **Dashboard** — total billed, collected, outstanding, overdue, 6-month billing chart, follow-up list
- **Invoice editor with live A4 preview** — line items with HSN/SAC, quantity, rate and GST slab (0/5/12/18/28%)
- **Correct GST math** — intra-state CGST + SGST, inter-state IGST, decided by place of supply; discount, round-off, integer-paise arithmetic (no float errors)
- **Amount in words** in the Indian system (thousand / lakh / crore)
- **Print / Save PDF** with a clean print stylesheet
- **UPI payment link** generated per invoice (`upi://pay?…` with amount filled in) + bank details on the invoice
- **WhatsApp share** — prefilled message with invoice number, amount, due date and UPI link
- **Clients** — saved once with GSTIN/state, reused everywhere; per-client outstanding balance
- **Status tracking** — draft / sent / paid, overdue detected automatically from due date
- **Search, filter, sort** invoices; duplicate for recurring monthly billing
- **Backup & restore** (JSON), **CSV export** for your CA / Excel / GSTR working
- **Keyboard shortcuts** — `N` new invoice, `/` search, `Ctrl+S` save
- Sample data on first load so you can see it working immediately

## Quick start

No build step, no dependencies.

```bash
git clone https://github.com/saifmodan2006/billkhaata.git
cd billkhaata
# open index.html in your browser, or serve it:
python3 -m http.server 8000
# → http://localhost:8000
```

Or just use the hosted version on GitHub Pages (link in the repo About section) — your data still stays in your browser.

**First steps:** open *Business settings*, add your business name, state, GSTIN and UPI ID. Then press `N`, pick a client, add items, Save, and Print / Save PDF.

## Agent Skills included

Two original [Agent Skills](skills/) for coding assistants, in the open `SKILL.md` format:

- [`invoice-gst-india`](skills/invoice-gst-india/SKILL.md) — GST invoice rules, CGST/SGST/IGST logic, UPI links, compliance checklist
- [`freelance-finance`](skills/freelance-finance/SKILL.md) — pricing, payment terms, follow-ups and cash-flow habits for freelancers

More skills live in the companion project [Sketchlane Studio](https://github.com/saifmodan2006/sketchlane-studio).

## Roadmap

- [ ] Quotations / estimates that convert to invoices
- [ ] Recurring invoice reminders
- [ ] Credit notes
- [ ] GSTR-1 style summary export
- [ ] Multi-currency invoices for foreign clients
- [ ] PWA install + offline cache

## Contributing

Issues and pull requests welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Please keep it dependency-free and local-first.

## License

[MIT](LICENSE) © 2026 Saif Modan

Built by **Saif Modan**, Full Stack AI Engineer — [devbysaif.in](https://devbysaif.in) · saifmodan000@gmail.com

> BillKhaata helps you create GST invoices; it is not accounting or tax advice. For filing (GSTR-1/3B, e-invoicing IRN), work with your CA.
