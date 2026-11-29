-- Prevent duplicate notification e-mails.
alter table public.bookings
  add column if not exists request_email_sent_at timestamptz,
  add column if not exists confirmed_email_sent_at timestamptz;
