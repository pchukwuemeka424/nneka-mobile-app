# Nneka v2 Architecture

## Scope

1. Pregnancy tracking
2. Week-by-week guidance
3. Antenatal appointments + reminders
4. Pregnancy check-ins
5. Emergency SOS (SMS via Edge Function)
6. Hospital / doctor connection
7. Birth preparedness + transport plan
8. Omugwo postpartum care plan (+ caregiver invites, mood screening)
9. Baby Care Journey (birth → 2 years: weekly/monthly guidance, NPI immunisations, clinic visits)
10. ANC visit packs (IPTp / malaria education)
11. Low-bandwidth SMS / WhatsApp bridge
12. Maternity-capable facility directory
13. Cycle Intelligence: period tracking, predictions, PMS, delayed periods, private log, Ask Nneka, push reminders, mood diary, reports. See [CYCLE_INTELLIGENCE.md](./CYCLE_INTELLIGENCE.md)

## Layout

```
src/
  app/                 # Expo Router screens
  components/ui/       # Design system primitives
  constants/           # Theme tokens
  content/             # Offline week content fallback
  features/            # Domain APIs (auth, pregnancy, care, etc.)
  lib/                 # Supabase client, calculations, notifications
  stores/              # Zustand auth + pregnancy state
  types/               # Database typings
supabase/
  migrations/          # New schema + RLS + seed
  functions/sos-alert/ # SOS delivery worker
  functions/ask-nneka/ # Cycle knowledge-base answers (safety-first, no LLM)
  functions/cycle-notify/ # Expo push dispatch for planned cycle notifications
  tests/               # Rolled-back RLS check scripts
.maestro/              # E2E flows
```

Cycle code follows the same split: pure logic lives in `src/lib/cycle` and is unit-tested; content in `src/content/cycle`; data access in `src/features/cycle`; screens under `src/app/cycle`.

## Data flow

- Auth session stored in SecureStore (native) / AsyncStorage (web)
- Active pregnancy cached locally for offline week display
- Mutations go to Supabase with RLS
- SOS creates an event, then invokes Edge Function; UI shows honest delivery status
- Cycle predictions are computed on the device from recorded periods, then stored as append-only versioned rows. Database triggers re-plan server push notifications, which pg_cron dispatches through `cycle-notify`

## Clinical responsibility

- Week content is educational until `clinically_reviewed = true`
- Check-in warnings are rule-based, not AI diagnosis
- SOS never claims successful delivery without channel confirmation
- Cycle content, Ask Nneka answers and report observations are educational, awaiting clinical review, and never diagnose. Fertility estimates are never presented as contraception
