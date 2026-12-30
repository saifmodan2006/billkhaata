---
name: invoice-gst-india
description: Use when building or reviewing GST invoicing for Indian freelancers/small businesses — tax invoice fields, CGST/SGST vs IGST logic, HSN/SAC, UPI payment links, amount-in-words, and compliance checklists.
---

# GST Invoicing (India)

## When to use
Any feature that creates, calculates, prints or exports a GST tax invoice for an
Indian seller, especially freelancers and service providers.

## Required invoice fields
Seller name/address/GSTIN, invoice number (unique, sequential per financial
year, max 16 chars), invoice date, buyer name/address/GSTIN (if registered),
place of supply, HSN (goods) or SAC (services) per line, quantity, rate,
taxable value, GST rate and amount split by tax head, total, amount in words,
signature block. Reverse-charge note if applicable.

## Tax head logic (the part everyone gets wrong)
- Seller state == place of supply → **intra-state**: CGST = SGST = half the GST rate each.
- Different → **inter-state**: IGST = full rate.
- Place of supply for services is generally the buyer's location; for exports
  it is outside India (zero-rated — flag LUT/bond handling, don't guess).
- Compute money in integer paise; round only at the end (nearest rupee round-off line).

## Workflow
1. Capture seller state once in settings; default place of supply from the client's state, always editable.
2. Per-line GST slab (0/5/12/18/28%); discount applies before tax.
3. Show the split explicitly on the invoice (CGST + SGST lines, or IGST line) — never a single "GST" line for B2B.
4. Amount in words in the Indian system (lakh/crore), matching the rounded total.
5. Add a UPI payment link: `upi://pay?pa=<vpa>&pn=<name>&am=<total>&cu=INR&tn=<invoice no>` and a WhatsApp share text with number, amount and due date.
6. Export CSV (invoice, client, dates, taxable, GST, total) so a CA can reconcile GSTR-1/3B.

## Quality bar
- Totals reconcile to the paisa; test intra-state, inter-state, discount + tax, and 0% cases.
- Invoice numbers never repeat, even after deletion — keep a counter, don't reuse.
- Sample/demo data uses fictional GSTINs and businesses only.

## Common mistakes
- Floating-point money math; tax calculated on the pre-discount amount.
- Hard-coding IGST for everyone, or splitting CGST/SGST on inter-state sales.
- Promising e-invoicing (IRN via IRP) or GSTR filing inside a client-side tool — those need government portal integration; say so plainly.
- Storing bank/UPI details on a server when local storage would do.

## Disclaimer to include in products
"This tool helps create GST invoices; it is not accounting or tax advice."
