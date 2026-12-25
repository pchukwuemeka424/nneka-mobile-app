# Nneka — Maternal & Women's Health Mobile App (v2)

**Nneka** is a comprehensive, culturally grounded Expo / React Native mobile application for maternal and women's health. Built with TypeScript and Supabase, Nneka accompanies women across every stage of their reproductive and early-parenting journey—**menstrual cycle tracking**, **pregnancy monitoring**, **postpartum (*Omugwo*) recovery**, and **baby care**—while connecting them directly to verified healthcare providers, hospitals, caregivers, and emergency support.

The app serves two distinct roles inside one unified codebase:
1. **Mothers & Women** — personalized tracking, daily health guidance, AI & voice support (*Ask Nneka*), doctor bookings, real-time consultations, and one-tap emergency SOS.
2. **Healthcare Providers** — a dedicated clinical portal for managing availability, syncing appointments to device calendars, chatting with patients, and receiving consultation payouts.

---

## Summary of App Features

### 1. Onboarding, Authentication & Role-Based Experience
- **Auth & Security (`(auth)/`, `welcome`, `onboarding`)**: Email/phone registration, login, password recovery, and secure session persistence via `expo-secure-store`.
- **Guided Onboarding**: Captures the user's current life stage (cycle tracking, pregnant, or postpartum/baby care) to personalize the home dashboard, reminders, and educational content.

### 2. Pregnancy & Maternal Journey (`(tabs)/pregnancy`, `pregnancy/`, `journey/`, `anc/`, `birth-prep`)
- **Week-by-Week Pregnancy Guide (`pregnancy/weeks`, `pregnancy/week/[week]`)**: Detailed fetal development milestones, maternal body changes, daily expectations, and warm daily pregnancy messages.
- **Antenatal Care (ANC) Packs (`anc/[packId]`)**: Structured antenatal visit checklists and preparation packs aligned to pregnancy stages.
- **Birth Preparation (`birth-prep`)**: Interactive hospital bag, birth plan, and labor-readiness checklist.
- **Kick Counter (`journey/kicks`)**: Live fetal movement session tracker to monitor baby's activity patterns.
- **Contraction Timer (`journey/contractions`)**: Real-time timer measuring contraction duration, frequency, and intervals to help recognize active labor.

### 3. Daily Check-Ins (`check-in`)
- Quick daily wellness logging for mood, symptoms, weight (`weight_kg`), and warning signs, surfacing timely guidance and feeding context into the care timeline.

### 4. Menstrual Cycle Intelligence (`cycle/`)
- **Cycle Setup & Calendar (`cycle/setup`, `cycle/calendar`, `cycle/log-period`)**: Period predictions, fertile window estimates, and visual cycle calendar.
- **Multi-Tab Daily Logger (`cycle/day/[date]`)**: Log **Period flow**, **Symptoms**, **Feelings**, **Sex/Intimacy**, **Tests**, **Body metrics**, and **Notes** for any date.
- **Biometric-Locked Intimacy Log (`cycle/intimacy`)**: Protected with Face ID / Touch ID via `expo-local-authentication`.
- **Insights, History & Reports (`cycle/insights`, `cycle/history`, `cycle/reports`, `cycle/body-week`)**: Cycle length trends, symptom patterns, body-week summaries, and exportable/shareable cycle reports.
- **Guided Support (`cycle/feeling`, `cycle/mood`, `cycle/symptoms`, `cycle/delayed`, `cycle/coach`, `cycle/learn/`)**: AI-assisted feeling insights, delayed-period guidance, cycle coaching, and a curated library of reproductive health articles.

### 5. Baby Care & Postpartum (*Omugwo*) (`baby-care/`, `omugwo/`, `caregiver/`)
- **Weekly & Monthly Baby Guides (`baby-care/week/[week]`, `baby-care/month/[month]`)**: Age-appropriate developmental guidance from newborn through infancy.
- **Baby Trackers**: Dedicated screens for **Feeding (`baby-care/feeding`)**, **Growth (`baby-care/growth`)**, **Milestones (`baby-care/milestones`)**, **Immunizations (`baby-care/immunizations`)**, **Pediatric Visits (`baby-care/visits`)**, and **Illness Logging (`baby-care/illness`)**.
- **Omugwo Postpartum Support (`omugwo/`)**: Culturally relevant postpartum recovery guidance, maternal rest, nutrition, and emotional well-being.
- **Caregiver Bridge (`caregiver/`)**: Tools to keep partners, family members, and caregivers informed and coordinated.

### 6. Ask Nneka — AI & Voice Assistant (`cycle/ask`, `voice/`, `ask-nneka`)
- **Context-Aware Health Assistant**: Answers questions using the user's journey context and a curated maternal/cycle knowledge base, backed by clinical safety guardrails.
- **Voice Mode (`ask-nneka-voice`)**: Natural neural voice playback so mothers can listen to answers hands-free.

### 7. Doctor Discovery, Bookings, Payments & Chat (`doctors`, `doctor/[providerId]`, `payment-complete`, `chat/`)
- **Provider Directory (`doctors`, `doctor/[providerId]`)**: Browse healthcare providers, view profiles and available time slots, and request consultations.
- **Payments (`flutterwave`, `BankTransferSheet`)**: Pay consultation fees seamlessly via **Flutterwave** or **bank transfer** with payment confirmation (`payment-complete`).
- **Real-Time Consultation Chat (`chat/`, `chat/[conversationId]`)**: Direct messaging between mother and doctor powered by Supabase Realtime, automatically unlocked once booking payment is confirmed.

### 8. Emergency SOS & Hospital Connection (`sos/`, `hospital`)
- **One-Tap Emergency SOS (`sos/`)**: Captures live GPS coordinates via `expo-location` and triggers the `sos-alert` Edge Function to notify designated emergency contacts and care teams.
- **Hospital Connection (`hospital`)**: View and connect with linked or nearby hospitals for antenatal and emergency care.

### 9. Unified Notifications & Smart Reminders (`notifications`, `provider/notifications`, `cycle/notifications`)
- **Smart Local Scheduler**: Budgeted, staggered daily care and cycle reminders with a custom notification sound (`assets/sounds/nneka_notification.wav`).
- **Push Notifications & In-App Inbox**: Real-time alerts for booking requests, booking decisions, chat messages, and cycle reminders, with a unified notification inbox for both mothers and providers.

### 10. Healthcare Provider Portal (`provider/`)
- **Provider Dashboard (`provider/(tabs)/index`)**: At-a-glance view of today's appointments, pending booking requests, and quick actions.
- **Schedule & Availability (`provider/(tabs)/schedule`, `provider/availability`)**: Configure working hours, accept or decline bookings, and sync appointments to the device calendar (`expo-calendar`).
- **Patients & Messaging (`provider/(tabs)/patients`, `provider/(tabs)/messages`)**: Manage connected patients and respond to consultation messages in real time.
- **Earnings & Payouts (`provider/earnings`, `provider/bank-account`)**: Track consultation revenue, configure payout bank details, and receive automated Flutterwave payouts.
- **Profile & Settings (`provider/(tabs)/profile`, `provider/settings`, `provider/notifications`)**: Manage provider credentials, preferences, and alerts.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Mobile Framework** | Expo SDK 58, React Native 0.88, React 19 |
| **Navigation** | Expo Router (file-based routing in `src/app/`) |
| **Language** | TypeScript (`tsc --noEmit`) |
| **Backend & Database** | Supabase (Auth, PostgreSQL, Row Level Security, Realtime, Deno Edge Functions) |
| **State & Data** | Zustand + TanStack Query |
| **Forms & Validation** | React Hook Form + Zod |
| **Payments** | Flutterwave (payments, webhooks, provider payouts) + Bank Transfer |
| **Native Modules** | `expo-secure-store`, `expo-notifications`, `expo-location`, `expo-local-authentication`, `expo-calendar`, `expo-audio`, `expo-video`, `expo-speech`, `expo-haptics`, `expo-gl` / `three` |
| **Testing** | Jest + `jest-expo` |

---

## Project Structure

```text
.
├── app.json                    # Expo config, permissions, and native plugins
├── assets/                     # Icons, splash screen, images, and notification audio
├── docs/                       # Extended architecture, cycle intelligence, and setup guides
├── src/
│   ├── app/                    # Expo Router routes & layouts (84 screens)
│   ├── components/             # Reusable UI primitives and feature components
│   ├── constants/              # Design tokens and theme (`theme.ts`)
│   ├── content/                # Static educational content, daily expectations, templates
│   ├── features/               # Domain modules (API clients, hooks, stores)
│   │   ├── appointments/  auth/        babyCare/     birthPrep/   chat/
│   │   ├── checkins/      cycle/       doctors/      emergency/   hospital/
│   │   ├── journey/       messaging/   notifications/ omugwo/     payments/
│   │   └── payouts/       pregnancy/   voice/
│   ├── lib/                    # Supabase client/realtime, notification scheduler, cycle/pregnancy math
│   ├── stores/                 # Global Zustand stores (`authStore.ts`)
│   └── types/                  # Generated Supabase database types (`database.ts`)
└── supabase/
    ├── config.toml             # Local Supabase CLI config
    ├── functions/              # 10 Deno Edge Functions
    ├── migrations/             # Incremental SQL schema, RLS, Realtime, and seed migrations
    └── tests/                  # SQL RLS verification scripts
```

---

## Supabase Edge Functions

| Function | Responsibility |
| --- | --- |
| `ask-nneka` | AI maternal & cycle health assistant with safety guardrails and knowledge base retrieval |
| `ask-nneka-voice` | Neural text-to-speech synthesis for Ask Nneka voice responses |
| `cycle-feeling-insight` | Personalized insights for logged cycle moods and feelings |
| `cycle-notify` | Dispatches scheduled cycle push notifications |
| `flutterwave` | Consultation payment initialization, verification, webhooks, and provider payouts |
| `message-bridge` | Bridges messages across mothers, caregivers, and care teams |
| `notify-booking-decision` | Alerts mothers when a provider accepts or declines a consultation |
| `notify-doctor-booking` | Alerts doctors when a new consultation booking is submitted |
| `register-mother` | Handles mother registration and initial profile setup |
| `sos-alert` | Dispatches emergency SOS alerts with location data |

---

## Getting Started

### Prerequisites
- Node.js (LTS) and npm
- Expo CLI (`npx expo`)
- iOS Simulator (Xcode), Android Emulator (Android Studio), or a physical device with Expo Go / dev build
- A configured [Supabase](https://supabase.com/) project

### 1. Install Dependencies

```bash
npm install
```

> Always install new Expo/React Native packages with `npx expo install <package>` to keep versions compatible with Expo SDK 58.

### 2. Configure Environment Variables

Create a `.env` file in the project root:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

> **Security**: Never place `service_role` keys or payment secret keys in the mobile app or in `EXPO_PUBLIC_*` variables. Store server secrets exclusively in Supabase Edge Function secrets.

### 3. Run the App

```bash
npm start       # Start Expo development server
npm run ios     # Run on iOS Simulator
npm run android # Run on Android Emulator
```

### 4. Quality Checks & Tests

```bash
npm run typecheck   # TypeScript check (tsc --noEmit)
npm test            # Run Jest unit tests
npm run test:watch  # Run Jest in watch mode
npm run lint        # Run Expo ESLint checks
```

---

## Additional Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System and module architecture
- [`docs/CYCLE_INTELLIGENCE.md`](docs/CYCLE_INTELLIGENCE.md) — Cycle prediction and intelligence details
- [`docs/SETUP.md`](docs/SETUP.md) — Detailed environment and Supabase setup instructions

---

## Development Guidelines

- **Routes vs. Logic**: Keep only Expo Router screens and layouts in `src/app/`. Place domain logic, hooks, API clients, and UI components in `src/features/`, `src/components/`, and `src/lib/`.
- **Design Tokens**: Use centralized colors, spacing, and typography from `src/constants/theme.ts`.
- **Native Modules**: Prefer official Expo modules over third-party native libraries.
- **Clinical Safety**: Do not invent clinical recommendations; mark educational content for clinical review.
- **Database Safety**: Do not run destructive operations against remote Supabase projects without explicit authorization.
