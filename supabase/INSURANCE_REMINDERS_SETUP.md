# Insurance expiry email reminders — Supabase setup

The insurance tab and tables are included in the KTA-WEBSITE repository. Apply the database migration first, then deploy the Edge Function and schedule it.

## 1. Apply the database migration

In Supabase Dashboard → SQL Editor, run the contents of:

`supabase/migrations/202612020003_company_insurance.sql`

## 2. Deploy the Edge Function

Create/deploy the function named `insurance-reminders` using:

`supabase/functions/insurance-reminders/index.ts`

Keep JWT verification enabled. The scheduled request uses the Supabase service-role JWT and the function checks that the Authorization header matches the server-side `SUPABASE_SERVICE_ROLE_KEY`.

The function also uses the existing `RESEND_API_KEY` and optional `EMAIL_FROM` secrets. Never put a service-role key in frontend code or send it in chat.

## 3. Configure daily scheduling

In Supabase Dashboard → SQL Editor, run the following once. Replace only `PASTE_SERVICE_ROLE_KEY_HERE` with the project's service_role key directly in the SQL editor. Do not share that key with anyone. Vault stores it encrypted.

```sql
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

select vault.create_secret(
  'https://aprljdufrfvgvetxfttd.supabase.co',
  'kta_insurance_supabase_url',
  'Supabase project URL used by the insurance reminder schedule'
);

select vault.create_secret(
  'PASTE_SERVICE_ROLE_KEY_HERE',
  'kta_insurance_service_role_key',
  'Service role JWT used only by the scheduled Edge Function request'
);

select cron.schedule(
  'kta-insurance-expiry-reminders',
  '0 7 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'kta_insurance_supabase_url')
      || '/functions/v1/insurance-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'kta_insurance_service_role_key')
    ),
    body := jsonb_build_object('source', 'supabase-cron')
  );
  $$
);
```

This runs daily at 07:00 Israel time only if the project's database timezone is set to Asia/Jerusalem; otherwise adjust the cron time to the database timezone. The function itself calculates expiry dates using Asia/Jerusalem.

If you need to change the schedule later, unschedule the existing job first:
```sql
select cron.unschedule('kta-insurance-expiry-reminders');
```

## 4. Configure reminders in the Admin Panel

Open Admin → Insurances. Set the recipient email and reminder days (default: 30, 15, 7, 1, 0), then save. The reminder log prevents duplicate emails for the same policy expiry and reminder day.

## 5. Email sender

The function uses the existing Resend project secrets. For reliable delivery to any recipient, verify your sending domain in Resend and set `EMAIL_FROM` to an address on that verified domain.
