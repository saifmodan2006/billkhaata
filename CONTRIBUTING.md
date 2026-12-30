# Contributing to BillKhaata

Thanks for helping freelancers bill without subscriptions.

## Ground rules
- **Local-first, always.** No accounts, no servers, no analytics, no trackers. User data stays in the browser.
- **Dependency-free.** Vanilla HTML/CSS/JS, no build step, no CDN. If it needs `npm install`, it doesn't belong here.
- **Original work only.** Don't copy code, UI or text from other invoice products.
- **Money math in integer paise.** Add a test case in your PR description for any calculation change (intra-state, inter-state, discount, 0% GST).

## Workflow
1. Fork, branch, make your change.
2. Test by opening `index.html` (or `python3 -m http.server`) — create, edit, print-preview and export an invoice.
3. Open a PR describing what changed and how you tested it.

## Good first issues
Quotation mode, credit notes, recurring reminders, multi-currency, PWA offline support — see the README roadmap.
