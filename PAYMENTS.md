# Tranzila payments — setup

Payments are OFF until `PAYMENTS_ENABLED = true` in `assets/js/config.js`.

1. Run `supabase/migrations/202611290003_payments.sql` in the Supabase SQL Editor.
2. Deploy the Edge Functions `tranzila-checkout` (JWT required) and `tranzila-notify` (JWT verification OFF — Tranzila calls it).
3. Set Edge Function secrets: `TRANZILA_TERMINAL`, `TRANZILA_APP_KEY`, `TRANZILA_APP_SECRET`, `TRANZILA_HANDSHAKE` (`on` or `off`). Never put these in the repo.
4. Test with a small real amount, then set `PAYMENTS_ENABLED = true`.

The server computes the amount; the notify function only records "payment reported". Staff verify in the Tranzila dashboard and press Confirm in the admin panel.
