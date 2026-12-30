# Research: open-source alternatives people are building (Dec 2026)

Saif's brief: don't just clone a design tool — find any app where an open-source
alternative would be genuinely useful day-to-day, research what people are
building and loving, and ship the best one in the same local-first format as
[Sketchlane Studio](https://github.com/saifmodan2006/sketchlane-studio).
All product names below are mentioned nominatively for comparison only;
BillKhaata's name, code, UI and text are original.

## Landscape

### Invoicing / billing alternatives (Zoho Invoice, FreshBooks, QuickBooks, Tally, Vyapar)
- **Invoice Ninja** (~10.8k stars) — the biggest name, but source-available
  (Elastic License, not OSI open source) and needs a PHP/Laravel server stack.
  Source: https://fossshelf.com/tools/invoiceninja
- **InvoiceShelf** (AGPL, ~2.2k stars), **InvoicePlane** (MIT, ~3.3k),
  **SolidInvoice**, **Invio**, **Invoicerr** — capable, but all self-hosted
  server apps (Docker/PHP). Source: https://appsgit.com/best/invoice-generators
- **Billframe** — local-first invoice app positioning directly against
  subscription cloud SaaS and third-party storage of financial records.
  Source: https://github.com/letscooktech-studio/billframe
- **Free GST Billing Software** (~600 stars) — India-focused, offline, GST
  invoices + GSTR reports as a Tally alternative, but a desktop install aimed
  at shops/traders with inventory and stock.
  Source: https://github.com/IamRamgarhia/Free-GST-Billing-Software
- **invoice-builder** — offline-first invoicing/quoting, Electron desktop or
  Docker self-host. Source: https://github.com/piratuks/invoice-builder

### CRM alternatives (HubSpot, Salesforce, Pipedrive)
- **Twenty** (~45–63k stars, AGPL), **Krayin** (MIT, Laravel), **EspoCRM**,
  **SuiteCRM**, **Frappe CRM** — powerful, all server-hosted, medium-to-hard
  self-hosting. Sources: https://techsy.io/en/blog/open-source-crm-startups ·
  https://noai.openaltfinder.com/alternatives-to/hubspot
- **Hermit CRM** — a "CRM for one" for freelancers, Markdown files + git,
  macOS-first, needs a local install. Source: https://github.com/Hermit-CRM/hermit-crm

### The pain points (India freelancers specifically)
- GST invoices must show GSTIN, client GSTIN, place of supply and the correct
  CGST/SGST or IGST split; clients pay by UPI and communicate on WhatsApp;
  Western tools price in dollars (~₹1,250/month) and ignore GST/UPI.
  Source: https://tryrinto.com/blog/best-invoicing-software-freelancers-india
- Free billing tiers cap invoices (typically 20–50/month), single user, and
  lock you in once your numbering and customer database live inside them.
  Sources: https://www.ahadglobalventures.com/blog/free-gst-billing-software-vs-paid-which-is-better ·
  https://blog.kratuailabs.com/2026/08/16/gst-billing-software-free-guide/

## Decision: GST invoice studio for freelancers

| Candidate | Daily usefulness | Pain clarity | Static local-first fit | Verdict |
|---|---|---|---|---|
| GST invoice generator | Every client, every month | Subscription + data lock-in + GST/UPI gaps | Excellent — CRUD, math, print | **Chosen** |
| Mini CRM / lead pipeline | High for sellers | Per-seat pricing | Good, but crowded (Twenty, Krayin, Hermit) and team features don't fit local-first | Runner-up |
| Booking page (Calendly alt) | Medium | Sign-up walls | Needs a server for real bookings | Skip |
| Form builder (Typeform alt) | Medium | Response caps | Needs a server to collect responses | Skip |
| Link-in-bio builder | Low–medium | Paywalled themes | Easy but shallow | Skip |

**The gap:** existing open-source invoicing is either a server you must host
(Invoice Ninja, InvoiceShelf), a desktop install for traders (Free GST
Billing), or a Western tool without GST/UPI/WhatsApp. Nobody offers a
**zero-install browser page** a freelancer can open, bill a client with correct
CGST/SGST/IGST + UPI link + WhatsApp share, and close — with data never
leaving the device and no invoice cap. That is BillKhaata.

Name check (2026-12-30): GitHub search for `billkhaata` returned 0
repositories; "Billora", "BillNest" and "BillSathi" were already used by
existing invoice apps, so they were rejected.
