# Nneka — Maternal & Women's Health Mobile App (v2)

Nneka is a cross-platform Expo / React Native mobile application for maternal and women's health, built with TypeScript and Supabase. It supports mothers across their entire reproductive and parenting journey—from menstrual cycle tracking and pregnancy monitoring to postpartum (*Omugwo*) and baby care—while also providing a dedicated portal for healthcare providers to manage schedules, bookings, patient messaging, and earnings.

---

## Key Features

### Mother & Patient Experience
- **Pregnancy & Journey Tracking**: Week-by-week pregnancy guidance, daily expectations, warm pregnancy messages, antenatal care (ANC) packs, birth preparation checklist, kick counter (`journey/kicks`), and contraction timer (`journey/contractions`).
- **Daily Check-Ins**: Track symptoms, mood, weight, and vitals with proactive health prompts.
- **Menstrual Cycle Intelligence (`cycle/`)**: Period logging, cycle calendar, symptom/mood/body/test tracking, private Face ID–locked intimacy log, insights, reports, delayed-period guidance, and educational articles.
- **Baby Care & Postpartum (`baby-care/`, `omugwo/`)**: Month-by-month baby care guides, immunization schedules, pediatric visit tracking, and culturally grounded *Omugwo* postpartum support.
- **Ask Nneka AI & Voice Assistant (`voice/`, `ask-nneka`)**: Context-aware conversational assistant with safety guardrails, knowledge base retrieval, and voice synthesis.
- **Doctor Discovery, Bookings & Payments (`doctors`, `doctor/[providerId]`, `payment-complete`)**: Browse healthcare providers, check availability, book consultations, and pay via Flutterwave or bank transfer.
- **Real-Time Chat & Caregiver Bridge (`chat/`, `caregiver/`)**: Direct messaging with doctors (unlocked after payment) and caregiver/family communication support.
- **Emergency SOS & Hospital Connection (`sos/`, `hospital`)**: One-tap emergency SOS alert with live location sharing to designated contacts and care teams, plus hospital lookup and connection.
- **Unified Notifications & Smart Reminders**: Local scheduled reminders (with budget and staggering logic), custom notification sound, in-app notification inbox, and Expo push notifications.

### Healthcare Provider Portal (`provider/`)
- **Provider Dashboard**: Overview of upcoming consultations, pending booking requests, and quick actions.
- **Schedule & Availability (`provider/availability`, `provider/(tabs)/schedule`)**: Manage working hours, sync appointments with the device calendar, and accept/decline bookings.
- **Patient Directory & Messaging (`provider/(tabs)/patients`, `provider/(tabs)/messages`)**: View connected patients and communicate in real time.
- **Earnings & Payouts (`provider/earnings`, `provider/bank-account`)**: Track consultation revenue, configure bank account details, and manage Flutterwave payouts.

---

## Tech Stack

- **Framework**: [Expo SDK 58](https://expo.dev/) + [React Native 0.88](https://reactnative.dev/) + React 19
- **Navigation**: [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routing in `src/app/`)
- **Language**: TypeScript (`strict` typechecking via `tsc --noEmit`)
- **Backend**: [Supabase](https://supabase.com/) (Auth, PostgreSQL, Row Level Security, Realtime, Edge Functions)
- **State & Data Fetching**: [Zustand](https://zustand-demo.pmnd.rs/) + [TanStack Query](https://tanstack.com/query)
- **Forms & Validation**: React Hook Form + Zod
- **Native Capabilities**: `expo-secure-store`, `expo-notifications`, `expo-location`, `expo-local-authentication`, `expo-calendar`, `expo-audio`, `expo-video`, `expo-speech`, `expo-haptics`, `expo-gl` / `three`
- **Testing**: Jest + `jest-expo`

---

## Project Structure

```text
.
├── app.json                    # Expo app config, permissions, and native plugins
├── assets/                     # App icons, splash screen, images, and notification sounds
├── src/
│   ├── app/                    # Expo Router screens and layouts (routes only)
│   │   ├── (auth)/             # Authentication screens (sign-in, sign-up, forgot-password)
│   │   ├── (tabs)/             # Main mother tab navigation (Home, Pregnancy, Care, Profile)
│   │   ├── anc/                # Antenatal care packs
│   │   ├── baby-care/          # Baby care dashboard, monthly guides, visits, immunizations
│   │   ├── caregiver/          # Caregiver bridge screens
│   │   ├── chat/               # Conversation list and real-time chat room
│   │   ├── cycle/              # Cycle tracker, calendar, day logs, insights, coach, learn
│   │   ├── doctor/             # Individual doctor profile & booking flow
│   │   ├── journey/            # Kick counter and contraction timer
│   │   ├── omugwo/             # Postpartum care screens
│   │   ├── onboarding/         # User onboarding flow
│   │   ├── pregnancy/          # Week-by-week pregnancy views
│   │   ├── provider/           # Healthcare provider portal (tabs, availability, earnings, bank)
│   │   └── sos/                # Emergency SOS flow
│   ├── components/             # Reusable UI primitives and feature-specific components
│   ├── constants/              # Design tokens and theme (`theme.ts`)
│   ├── content/                # Static educational content, daily expectations, templates
│   ├── features/               # Feature-based domain modules (API clients, hooks, stores)
│   │   ├── appointments/       ├── auth/               ├── babyCare/
│   │   ├── birthPrep/          ├── chat/               ├── checkins/
│   │   ├── cycle/              ├── doctors/            ├── emergency/
│   │   ├── hospital/           ├── journey/            ├── messaging/
│   │   ├── notifications/      ├── omugwo/             ├── payments/
│   │   ├── payouts/            ├── pregnancy/          └── voice/
│   ├── lib/                    # Shared utilities (Supabase client/realtime, notifications, cycle/pregnancy math)
│   ├── stores/                 # Global Zustand stores (e.g., `authStore.ts`)
│   └── types/                  # Generated Supabase database types (`database.ts`)
└── supabase/
    ├── config.toml             # Local Supabase CLI configuration
    ├── functions/              # Deno Edge Functions
    ├── migrations/             # Incremental SQL schema, RLS, and seed migrations
    └── tests/                  # SQL RLS verification scripts
```

---

## Supabase Backend & Edge Functions

All server-side logic and integrations run on Supabase Edge Functions under `supabase/functions/`:

| Function | Purpose |
| --- | --- |
| `ask-nneka` | AI maternal health assistant with safety guardrails and knowledge base context |
| `ask-nneka-voice` | Text-to-speech voice synthesis (`edgeTts`) for Ask Nneka |
| `cycle-feeling-insight` | Generates personalized insights for logged cycle feelings and symptoms |
| `cycle-notify` | Dispatches cycle-related push notifications |
| `flutterwave` | Handles Flutterwave payment initialization, verification, webhooks, and provider payouts |
| `message-bridge` | Bridges messages between mothers, caregivers, and care teams |
| `notify-booking-decision` | Notifies mothers when a provider accepts or declines a booking |
| `notify-doctor-booking` | Notifies doctors of new consultation booking requests |
| `register-mother` | Handles mother account registration and initial profile setup |
| `sos-alert` | Processes emergency SOS triggers and alerts designated contacts/care teams |

Database schema changes, Row Level Security (RLS) policies, Realtime publications, and seed data are managed via SQL migrations in `supabase/migrations/`, with RLS verification checks in `supabase/tests/`.

---

## Getting Started

### Prerequisites
- Node.js (LTS) and npm
- Expo CLI (`npx expo`)
- iOS Simulator (Xcode on macOS), Android Emulator (Android Studio), or Expo Go / development build on a physical device
- A configured [Supabase](https://supabase.com/) project

### 1. Install Dependencies

```bash
npm install
```

When adding new packages, always use `npx expo install <package>` to ensure Expo SDK 58–compatible versions.

### 2. Configure Environment Variables

Create a `.env` file in the project root with your Supabase credentials:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

> **Security Note**: Never place Supabase `service_role` keys or payment secret keys in the mobile app or `.env` with `EXPO_PUBLIC_` prefixes. Secrets belong strictly in Supabase Edge Function environment secrets.

### 3. Start the Development Server

```bash
npm start
# or target a specific platform:
npm run ios
npm run android
```

---

## Scripts & Quality Checks

```bash
npm start          # Start Expo dev server
npm run ios        # Launch on iOS Simulator
npm run android    # Launch on Android Emulator
npm run typecheck  # Run TypeScript compiler check (tsc --noEmit)
npm test           # Run Jest unit test suite
npm run test:watch # Run Jest in watch mode
npm run lint       # Run Expo ESLint checks
```

---

## Development Guidelines

- **Routing**: Keep only route screens and layouts inside `src/app/`. Place business logic, hooks, API calls, and UI components in `src/features/`, `src/components/`, and `src/lib/`.
- **Design Tokens**: Use centralized colors, spacing, and typography from `src/constants/theme.ts`.
- **Native Modules**: Prefer official Expo modules over third-party native libraries.
- **Clinical Safety**: Do not invent clinical recommendations; educational and health guidance content should be marked for clinical review.
- **Supabase Safety**: Avoid running destructive operations against remote Supabase projects without explicit authorization.
