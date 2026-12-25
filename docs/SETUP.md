# Nneka v2 — Setup Guide

This rebuild expects a **new** Supabase project. Do not reuse the old schema.

## 1. Create a Supabase project

1. Open [https://supabase.com](https://supabase.com) and create a new project.
2. Wait until the database is ready.

## 2. Configure environment variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Set:

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

Never put the **service role** key in the mobile app or in `EXPO_PUBLIC_*` variables.

## 3. Run migrations

From the project root, with the Supabase CLI logged in and linked:

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

Migrations included:

- `20261125120000_nneka_v2_schema.sql`
- `20261125120100_nneka_v2_rls.sql`
- `20261125120200_nneka_v2_seed.sql`
- `20261129163000_check_ins_weight_kg.sql`
- `20261201190000_differentiation_features.sql` (Omugwo, birth prep, facilities, messaging, caregivers)
- `20261201200000_baby_care_journey.sql` (Baby Care progress, immunisations, clinic visits)
- `20261213140000_cycle_calendar.sql` … `20261223150200_cycle_reports_private_helpers.sql` (Cycle Intelligence; see [CYCLE_INTELLIGENCE.md](./CYCLE_INTELLIGENCE.md))
- `20261224140000_doctor_booking_enums.sql` and `20261224140100_doctor_booking_chat.sql` (doctor pricing, availability, booking requests, Paystack payment state, chat)

You can also apply migrations without the CLI or Docker by running each file in order in the Supabase SQL editor or through the Management API.

After the Cycle Intelligence push migration, store the dispatch URL in Vault once:

```sql
select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co/functions/v1/cycle-notify', 'cycle_notify_url');
```

The `cycle_sensitive_key` and `cycle_notify_secret` Vault secrets are created automatically.

## 4. Configure Auth

In Supabase Dashboard → Authentication:

1. Keep **Email** provider enabled (the app maps phone numbers to a private `*@phone.nneka.app` identity so mothers still only type phone + password — no SMS).
2. Turn **Confirm email** **off** so registration can sign in immediately without an inbox.
3. Phone SMS provider is optional for Nneka login (not required for the phone + password UX).
4. Add redirect URLs for your Expo scheme if using deep links (`nneka://`).

If register/login shows a server / SSL error (`526`), the project API may be waking from free-tier hibernation — wait a few minutes, open the project in the Supabase dashboard, or contact Supabase support if it stays down.

## 5. Deploy Edge Functions

```bash
npx supabase functions deploy sos-alert
npx supabase functions deploy message-bridge
npx supabase functions deploy ask-nneka
npx supabase functions deploy cycle-notify --no-verify-jwt
```

`cycle-notify` is called by pg_cron with a Vault secret header, so JWT verification is off and the function checks the secret itself. `ask-nneka` keeps JWT verification on.

Optional, only if Expo "Enhanced push security" is enabled:

```bash
npx supabase secrets set EXPO_ACCESS_TOKEN=...
```

Set `expo.extra.eas.projectId` in `app.json` to your real EAS project UUID; push tokens cannot be issued without it.

Secrets for real SMS / WhatsApp delivery:

```bash
npx supabase secrets set SOS_SMS_PROVIDER=termii
npx supabase secrets set SOS_SMS_PROVIDER_KEY=...
npx supabase secrets set TERMII_SENDER_ID=Nneka
# or Africa's Talking:
# npx supabase secrets set SOS_SMS_PROVIDER=africastalking AT_USERNAME=...
# WhatsApp Business (message-bridge):
# npx supabase secrets set WHATSAPP_TOKEN=... WHATSAPP_PHONE_NUMBER_ID=...
```

Until SMS is configured, SOS events are stored and delivery is reported as **not confirmed**. The app must not claim alerts were received.

### Doctor payments, refunds and payouts (Flutterwave)

```bash
npx supabase secrets set FLUTTERWAVE_SECRET_KEY=FLWSECK-... FLUTTERWAVE_ENCRYPTION_KEY=...
npx supabase functions deploy flutterwave
```

Only `EXPO_PUBLIC_FLUTTERWAVE_PUBLIC_KEY` belongs in the app `.env`. The `flutterwave` function handles checkout, refunds, payout bank accounts and withdrawals, and re-verifies every transaction with the Flutterwave API before moving money. No webhook is registered (the Flutterwave account's single webhook URL is used by another app); payments are confirmed when the mother returns from checkout and by `sync_*` calls when payment screens open.

- Refunds: full and automatic when the doctor cancels a paid visit or the mother cancels at least 24 hours ahead; later cancellations create a refund request the doctor approves or rejects.
- Earnings: when a paid visit is marked completed, the doctor's wallet is credited with the price minus 10% commission. Withdrawals (minimum ₦1,000) go to a Flutterwave-verified bank account.

### Seed doctor accounts

Doctors use the same phone + password login screen as mothers. Their role comes from server-only `app_metadata`, so it cannot be self-assigned from the app.

```bash
SUPABASE_SERVICE_ROLE_KEY=... DOCTOR_SEED_PASSWORD='choose-a-password' node scripts/seed-doctors.mjs
```

This creates (or updates) five verified, bookable doctors with prices and weekly hours. They log in with `07000000001` … `07000000005` and `DOCTOR_SEED_PASSWORD`. Re-running is safe; add `--reset-passwords` to reset existing doctors' passwords. Keep the service-role key in your shell only.

Booking flow: mother requests a slot → doctor accepts or rejects → mother pays with Flutterwave → appointment is confirmed. Chat opens once the doctor accepts.

## 6. Storage

No required buckets for v2 MVP. Add private buckets later for documents if needed, with RLS.

## 7. Run the app

```bash
npm install
npx expo start
```

## 8. Test

```bash
npm test
npx tsc --noEmit
# E2E (development build + test account with cycle setup done)
maestro test -e NNEKA_PHONE=0803... -e NNEKA_PASSWORD=... .maestro/cycle
```

Database RLS checks: run `supabase/tests/cycle_reports_rls_check.sql` (self-contained, always rolls back) and `supabase/tests/cycle_rls_checks.sql` (fill in two user UUIDs first) in the SQL editor.

## Important safety notes

- Pregnancy week content is educational and marked `clinically_reviewed = false` until reviewed.
- Check-in warnings use explicit rules, not AI diagnosis.
- SOS never pretends delivery succeeded without channel confirmation.
- Do not drop or reset a remote production database without explicit authorization and backup.
