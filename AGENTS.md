# Nneka — Agent Guide (v2 rebuild)

Expo/React Native maternal care app. Focus: pregnancy tracking, week guidance, antenatal appointments, check-ins, SOS, hospital connection.

## Stack

- Expo SDK 58 + Expo Router (`src/app/`)
- TypeScript
- Supabase (Auth, Postgres, RLS, Edge Functions)
- Zustand + TanStack Query
- Feature-based modules under `src/features/`

## Commands

```bash
npx expo install <package>   # always — SDK-compatible versions
npx expo start
npx tsc --noEmit
npm test
```

## Rules

- Routes live in `src/app/`. Non-route code stays outside it.
- Design tokens: `src/constants/theme.ts`
- Never put service-role keys in the mobile app.
- Do not invent clinical recommendations; mark educational content for clinical review.
- Do not run destructive remote Supabase operations without explicit authorization.
- Prefer Expo modules over third-party native libraries.
