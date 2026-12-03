# Tranzila payment operations

## Current architecture

1. The customer signs in and submits a reservation request.
2. The customer website calls the Supabase `tranzila-checkout` Edge Function.
3. The Edge Function verifies the customer/booking relationship and calculates the amount from server-side booking data.
4. The customer enters card details on Tranzila's hosted payment page embedded in the checkout.
5. Tranzila calls the `tranzila-notify` Edge Function. This endpoint intentionally does not require a Supabase user JWT because it is a payment-provider callback; it performs its own transaction verification.
6. The notification handler verifies the transaction with Tranzila server-to-server and records the verified payment report.
7. Staff review the payment and confirm the booking separately. The database blocks confirmation of an online-paid booking until payment verification has succeeded.

## Required server-side configuration

Keep these values only in Supabase Edge Function secrets:

- `TRANZILA_TERMINAL`
- `TRANZILA_APP_KEY`
- `TRANZILA_APP_SECRET`
- `TRANZILA_HANDSHAKE` (provider-configured `on` or `off` value)

Never place these secrets, a Supabase service-role key, or payment credentials in this repository or browser code.

## Before accepting live customer payments

- Confirm the checkout and notification Edge Functions are deployed to the operational Supabase project.
- Confirm the secrets are set correctly in Supabase.
- Confirm the Tranzila callback URL is configured at the provider.
- Run an end-to-end test using Tranzila's approved test environment/terminal where available.
- Verify that a successful provider transaction is recorded against the correct pending booking.
- Verify that a failed, mismatched, duplicate or unverified callback cannot mark payment as verified or confirm a booking.
- Verify that the customer sees a pending/received state until K.T.A completes the separate booking confirmation.
- Reconcile the test transaction in the Tranzila merchant dashboard.

Do not test by fabricating callbacks against real customer bookings. Do not treat a redirect or browser message as proof of payment.

## Important

A successful website deployment is not a payment certification. The live payment path has not been declared end-to-end tested merely because the Edge Functions are deployed. Keep public launch/payment announcements conditional on a successful controlled test.
