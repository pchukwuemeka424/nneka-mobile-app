# Nneka — Maternal & Women's Health Mobile App (v2)

**Nneka** is a comprehensive, culturally grounded Expo / React Native mobile application for maternal and women's health. Built with TypeScript and Supabase, Nneka accompanies women across every stage of their reproductive and early-parenting journey—**menstrual cycle tracking**, **pregnancy monitoring**, **postpartum (*Omugwo*) recovery**, and **baby care**—while connecting them directly to verified healthcare providers, hospitals, caregivers, and emergency support.

The app serves two distinct roles inside one unified codebase:
1. **Mothers & Women** — personalized tracking, daily health guidance, AI & voice support (*Ask Nneka*), doctor bookings, real-time consultations, and one-tap emergency SOS.
2. **Healthcare Providers** — a dedicated clinical portal for managing availability, syncing appointments to device calendars, chatting with patients, and receiving consultation payouts.

---

## Summary of App Features

### 1. Onboarding, Authentication & Role-Based Experience
- **Auth & Security (`(auth)/`, `welcome`, `onboarding`)**: Email/phone registration, login, password recovery, and secure session persistence via `expo-secure-store`.
- **Guided Onboarding (`onboarding/`)**: Sets up the pregnancy by calculating the estimated due date from the last menstrual period (LMP), a known due date (EDD), or an ultrasound, which drives week-by-week content and reminders.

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

### 6. Ask Nneka — Health Q&A & Voice Assistant (`cycle/ask`, `voice/`, `ask-nneka`)
- **Safety-First Q&A**: Every question is safety-screened first (region-aware escalation, never a diagnosis), matched against a curated knowledge base, then optionally phrased by an LLM (Groq or OpenRouter) grounded on that curated answer. Personal context is only used with the user's consent; questions are not stored.
- **Voice Mode (`ask-nneka-voice`)**: Natural neural voice playback so mothers can listen to answers hands-free.
- **Feeling Insights (`cycle-feeling-insight`)**: Educational self-care tips generated from the daily "How are you feeling?" check-in (via OpenRouter, pending clinical review).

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

## App Workflows

### User Journey (Mother)

```mermaid
flowchart TD
    A[Launch app] --> B[Welcome screen]
    B --> C{Has account?}
    C -- No --> D[Register]
    C -- Yes --> E[Login]
    D --> F[Onboarding: pregnancy dating<br/>LMP / EDD / ultrasound]
    E --> G[Home dashboard]
    F --> G
    G --> H[Cycle tracking]
    G --> I[Pregnancy journey]
    G --> J[Baby care & Omugwo]
    G --> K[Find a doctor]
    G --> L[SOS emergency]
    G --> M[Ask Nneka]
```

The app always opens on `welcome` (not login). Onboarding sets up the pregnancy by calculating the estimated due date from the last menstrual period (LMP), a known due date (EDD), or an ultrasound. Cycle tracking has its own setup flow (`cycle/setup`).

### Doctor Booking → Payment → Chat

```mermaid
sequenceDiagram
    participant M as Mother
    participant App as Nneka App
    participant DB as Supabase
    participant FW as Flutterwave
    participant D as Doctor

    M->>App: Pick doctor & time slot
    App->>DB: Create appointment (status: requested)
    DB-->>D: notify-doctor-booking push
    D->>DB: Accept or reject
    DB-->>M: notify-booking-decision push
    Note over DB: Accepted → awaiting_payment<br/>Rejected → rejected
    M->>App: Pay (Flutterwave or bank transfer)
    App->>FW: pay_init / pay_verify
    FW-->>DB: Payment confirmed (payment_status: paid)
    Note over DB: Appointment scheduled,<br/>chat unlocked by RLS
    M->>D: Real-time chat (Supabase Realtime)
```

1. The mother requests a slot, and the doctor gets a push notification.
2. The doctor accepts or rejects, and the mother is notified.
3. If accepted, the appointment waits for payment. Payment runs through the `flutterwave` Edge Function.
4. Once payment is `paid`, database policies unlock the mother–doctor chat.
5. Cancellations and refunds also go through `flutterwave` (`cancel_booking`, `decide_refund`).

### Provider Earnings & Payouts

```mermaid
flowchart LR
    A[Paid consultations] --> B[Earnings balance]
    B --> C[Add bank account<br/>resolve_account + save_bank_account]
    C --> D[Request withdrawal]
    D --> E[Flutterwave transfer]
    E --> F[sync_withdrawals updates status]
```

### Emergency SOS

```mermaid
flowchart TD
    A[Mother taps SOS] --> B[Capture GPS location]
    B --> C[Create SOS event in Supabase]
    C --> D[sos-alert Edge Function]
    D --> E[Send SMS to emergency contacts<br/>Termii / Africa's Talking]
    E --> F{Delivered?}
    F -- Yes --> G[Status: sent]
    F -- No --> H[Status: failed, shown honestly in app]
```

The app never claims an alert was delivered unless the SMS provider confirms it.

### Cycle Predictions & Reminders

```mermaid
flowchart LR
    A[Log period / day data] --> B[Predictions computed on device]
    B --> C[Saved as versioned rows]
    C --> D[DB triggers re-plan notifications]
    D --> E[pg_cron]
    E --> F[cycle-notify sends Expo push]
```

### Ask Nneka

```mermaid
flowchart LR
    A[Question] --> B[Safety screening]
    B -- Urgent / self-harm --> C[Escalation guidance only]
    B -- Safe --> D[Match curated knowledge base]
    D --> E[Optional LLM phrasing<br/>Groq / OpenRouter]
    E --> F[Answer + disclaimer<br/>optional voice playback]
```

### Development Workflow

1. Create a branch from `main`.
2. Make changes: screens in `src/app/`, logic in `src/features/` and `src/lib/`.
3. For database changes, add a new timestamped SQL file in `supabase/migrations/` (never edit applied migrations).
4. Run `npm run typecheck`, `npm test`, and `npm run lint`.
5. Commit, push, and open a pull request.
6. Deploy Edge Functions with `supabase functions deploy <name>` and set secrets with `supabase secrets set` (never in the app).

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
| `ask-nneka` | Safety screening → curated knowledge-base match → optional LLM phrasing (Groq / OpenRouter) |
| `ask-nneka-voice` | Neural text-to-speech synthesis for Ask Nneka voice responses |
| `cycle-feeling-insight` | Educational self-care tips for the daily feeling check-in (OpenRouter) |
| `cycle-notify` | Dispatches planned cycle push notifications (triggered by `pg_cron`) |
| `flutterwave` | Payment init/verify, booking cancellation & refunds, bank lookup, provider withdrawals |
| `message-bridge` | Low-bandwidth SMS / WhatsApp bridge for opt-in nudges |
| `notify-booking-decision` | Alerts mothers when a provider accepts or declines a consultation |
| `notify-doctor-booking` | Alerts doctors when a new consultation booking is submitted |
| `register-mother` | Handles mother registration and initial profile setup |
| `sos-alert` | Sends emergency SOS SMS with location (Termii or Africa's Talking) and records honest delivery status |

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

---

## User Policy, Privacy & Terms of Use

> **Note**: The following outlines Nneka's baseline user policy and terms of use for the platform. Before public production release on the Apple App Store or Google Play Store, have these terms reviewed and finalized by qualified legal counsel for your target jurisdictions (e.g., NDPA/NDPR in Nigeria, UK GDPR/GDPR).

### 1. Medical & Clinical Disclaimer
- **Not Medical Advice**: Nneka provides educational information, pregnancy and baby tracking, cycle predictions, and wellness reminders for informational purposes only. It is **not** a substitute for professional medical advice, diagnosis, or treatment.
- **Not Contraception**: Menstrual cycle predictions and fertile-window estimates are statistical estimates based on user-logged data and must **never** be relied upon as contraception or to prevent pregnancy.
- **Emergency Care**: If you experience a medical emergency, contact local emergency services or go to the nearest hospital immediately. The in-app **SOS** feature relies on internet connectivity, GPS availability, and third-party SMS carriers (Termii / Africa's Talking), and delivery cannot be guaranteed in all conditions.

### 2. Eligibility & User Accounts
- Users must be at least **18 years old** (or have verified guardian consent where permitted by law) to create an account.
- You are responsible for maintaining the confidentiality of your login credentials and for the accuracy of the health and contact information you enter.
- Healthcare providers using the **Provider Portal** must hold valid, active professional credentials in their jurisdiction and comply with applicable clinical and confidentiality standards.

### 3. Privacy & Sensitive Health Data
- **Data Minimization & Security**: Health logs, pregnancy records, and messages are stored in Supabase with strict Row Level Security (RLS) so only authorized parties can access them. Authentication tokens are stored locally using `expo-secure-store`.
- **Biometric Protection**: Sensitive logs such as the intimacy log can be locked behind device biometrics (Face ID / Touch ID).
- **Ask Nneka & AI Processing**: Questions submitted to Ask Nneka are safety-screened and matched against curated content; optional LLM phrasing uses Groq or OpenRouter. Questions are not stored, personal cycle context is only used with your explicit consent, and private sexual-activity logs are never shared with Ask Nneka.
- **Location Access**: GPS location is requested only when you actively trigger an Emergency SOS alert, solely to share your coordinates with your designated emergency contacts and care team.
- **Data Rights**: Users may request access to, correction of, or deletion of their account and personal health data in accordance with applicable data protection laws.

### 4. Doctor Consultations, Payments & Refunds
- **Independent Providers**: Healthcare providers on Nneka are independent practitioners responsible for their own clinical advice and care.
- **Payments**: Consultation fees are processed through **Flutterwave** or supported bank transfers. Direct mother–doctor chat is unlocked only after payment confirmation.
- **Cancellations & Refunds**: Booking cancellations and refund requests are handled through the platform's booking lifecycle (`cancel_booking` / `decide_refund`). Approved refunds are returned via the original payment channel where supported.
- **Provider Payouts**: Provider earnings are disbursed to the verified bank account configured in the Provider Portal via Flutterwave transfers, subject to standard processing times and applicable platform fees.

### 5. Acceptable Use
Users agree not to:
- Trigger false or abusive Emergency SOS alerts.
- Harass, impersonate, or share unlawful or misleading content with patients, caregivers, or healthcare providers.
- Attempt to bypass authentication, Row Level Security, payment gates, or rate limits.

### 6. Limitation of Liability & Updates
- To the fullest extent permitted by law, Nneka and its operators are not liable for clinical outcomes, third-party carrier/payment outages, or decisions made based on educational content or cycle estimates.
- These terms and policies may be updated as features evolve; continued use of the app after updates constitutes acceptance of the revised terms.
