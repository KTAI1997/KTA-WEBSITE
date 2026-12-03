# K.T.A International — Customer Website

K.T.A International's public customer website for flight discovery, one-way reservation requests, passenger details, secure payment initiation and customer booking access.

**Live customer website:** https://ktai1997.github.io/KTA-WEBSITE/  
**Administration:** https://ktaadmin.vercel.app/ — all staff and administrator workflows are managed separately in KTA-ADMIN.

## Architecture

- Static customer interface hosted on GitHub Pages.
- Supabase Auth for customer accounts.
- Supabase database and Row Level Security for flight inventory, reservations and customer-owned booking data.
- Supabase Edge Functions for server-side booking/payment operations and notification handling.
- Tranzila hosted checkout; payment confirmation is verified server-to-server before staff confirmation.
- No administrator interface, staff data tools or privileged service keys belong in this public repository.

## Project structure

```
index.html
404.html
robots.txt
sitemap.xml
site.webmanifest
assets/
  css/styles.css
  images/logo.png
  js/
    config.js
    utils.js
    store.js
    booking.js
    auth.js
    content.js
    flights-api.js
    bookings-api.js
    i18n.js
    supabase-client.js
.github/workflows/deploy.yml
supabase/migrations/
```

Keep the script order at the end of `index.html` intact unless dependencies are reviewed.

## Local preview

Run from the repository root:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deployment

GitHub Actions deploys the repository to GitHub Pages on pushes to `main`. Check the **Deploy to GitHub Pages** workflow before announcing a release.

## Customer booking scope

- Self-service booking supports **one-way and round-trip flights** when active outbound and return schedules and inventory are published in Supabase.
- A round-trip is stored as one booking with two separately validated flight sectors, two seat reservations and one combined payment.
- Customers must sign in to submit a reservation request and view their own bookings.
- A reservation request reference is not an airline PNR, e-ticket or boarding pass.
- An e-ticket number is displayed only when one has actually been recorded.

## Payments and production readiness

The browser never contains Tranzila application secrets or a service-role key. Checkout is initiated through the Supabase Edge Function and the server calculates the payable amount. The Tranzila notification endpoint independently verifies transaction details before marking a payment as reported. Staff confirmation remains a separate operation.

A successful GitHub Pages deployment does **not** prove that a live payment or the full customer booking journey has been tested. Before accepting public live payments, complete a controlled end-to-end test using the provider's approved test setup or a specifically authorized low-value transaction, and verify the booking, payment notification, staff confirmation and customer-visible status.

See [PAYMENTS.md](PAYMENTS.md) for the operational payment checklist.
