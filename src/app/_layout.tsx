import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';

import { AppAlertHost, BrandSplash } from '@/components/ui';
import { colors, splash } from '@/constants/theme';
import { hasSeenWelcomeThisLaunch } from '@/lib/auth/welcomeGate';
import {
  toStoredNotification,
  useNotificationInboxStore,
} from '@/features/notifications/inboxStore';
import { ensureBookingChannel, notifyBookingDecisionLocally } from '@/lib/notifications/bookings';
import { registerForServerPush } from '@/lib/notifications/push';
import { ensureNotificationPermissions } from '@/lib/notifications/scheduler';
import { syncAllReminders } from '@/lib/notifications/reminders/sync';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { useAppRealtimeSync } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export const unstable_settings = {
  initialRouteName: 'welcome',
};

const AUTH_FORM_SCREENS = new Set(['login', 'register', 'forgot-password']);
const PROVIDER_ROOTS = new Set(['provider', 'chat']);

const REMINDER_SYNC_INTERVAL_MS = 30 * 60 * 1000;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const initializing = useAuthStore((s) => s.initializing);
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const hasPregnancy = usePregnancyStore((s) => !!s.pregnancy);

  useEffect(() => {
    if (initializing) return;

    const path = segments as string[];
    const root = path[0];
    const authScreen = path[1];
    const inAuth = root === '(auth)';
    const inWelcome = root === 'welcome';
    const inOnboarding = root === 'onboarding';
    const inIndex = root === 'index' || root === undefined;
    const onAuthForm = inAuth && !!authScreen && AUTH_FORM_SCREENS.has(authScreen);

    if (!session) {
      // Cold start always lands on welcome. Auth forms only after welcome this launch.
      if (inWelcome || (onAuthForm && hasSeenWelcomeThisLaunch())) return;
      router.replace('/welcome');
      return;
    }

    // Just signed in: wait for the profile so doctors don't flash mother onboarding.
    if (!profile && onAuthForm) return;

    if (profile?.role === 'provider') {
      if (!PROVIDER_ROOTS.has(root ?? '')) router.replace('/provider');
      return;
    }

    if (!profile?.onboarding_completed) {
      if (!inOnboarding) router.replace('/onboarding');
      return;
    }

    if (root === 'provider') {
      router.replace('/(tabs)');
      return;
    }

    if (inAuth || inWelcome || (inOnboarding && hasPregnancy) || inIndex) {
      router.replace('/(tabs)');
    }
  }, [initializing, session, profile, hasPregnancy, segments, router]);

  if (initializing) {
    return <View style={{ flex: 1, backgroundColor: splash.base }} />;
  }

  return <>{children}</>;
}

function NotificationRouter() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const ready = useAuthStore(
    (s) => !!s.session && (!!s.profile?.onboarding_completed || s.profile?.role === 'provider')
  );
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    const store = useNotificationInboxStore.getState();

    const syncDelivered = () => {
      void store.promoteDueReminders(userId);
      void Notifications.getPresentedNotificationsAsync()
        .then((presented) => {
          const mapped = presented
            .map((n) => toStoredNotification(n))
            .filter((item): item is NonNullable<typeof item> => item !== null);
          if (mapped.length > 0) store.recordNotifications(userId, mapped);
        })
        .catch(() => undefined);
    };

    syncDelivered();

    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      const mapped = toStoredNotification(notification);
      if (mapped) useNotificationInboxStore.getState().recordNotification(userId, mapped);
    });

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncDelivered();
    });

    return () => {
      receivedSub.remove();
      appStateSub.remove();
    };
  }, [userId]);

  useEffect(() => {
    if (!ready || !response) return;
    const key = `${response.notification.request.identifier}:${response.notification.date}`;
    if (handled.current === key) return;
    handled.current = key;
    if (userId) {
      const mapped = toStoredNotification(response.notification, { read: true });
      if (mapped) useNotificationInboxStore.getState().recordNotification(userId, mapped);
    }
    const href = response.notification.request.content.data?.href;
    if (typeof href === 'string' && href.startsWith('/')) {
      router.push(href as never);
    }
  }, [ready, response, router, userId]);

  return null;
}

/** Keeps on-device reminders topped up: once per sign-in, then on foreground at most every 30 min. */
function ReminderSync() {
  const userId = useAuthStore((s) =>
    s.profile?.onboarding_completed ? (s.user?.id ?? null) : null
  );
  const lastRun = useRef(0);

  useEffect(() => {
    if (!userId) return;
    const run = (force: boolean) => {
      const now = Date.now();
      if (!force && now - lastRun.current < REMINDER_SYNC_INTERVAL_MS) return;
      lastRun.current = now;
      void syncAllReminders(userId);
    };
    run(true);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') run(false);
    });
    return () => sub.remove();
  }, [userId]);

  return null;
}

/** Registers the device's Expo push token for signed-in doctors so they receive booking alerts. */
function ProviderPushSync() {
  const providerUserId = useAuthStore((s) =>
    s.session && s.profile?.role === 'provider' ? (s.user?.id ?? null) : null
  );
  const registeredFor = useRef<string | null>(null);

  useEffect(() => {
    if (!providerUserId || registeredFor.current === providerUserId) return;
    registeredFor.current = providerUserId;
    void (async () => {
      // Ask up front: registerForServerPush skips the prompt when the EAS project ID is missing.
      await ensureNotificationPermissions();
      await ensureBookingChannel();
      await registerForServerPush();
    })();
  }, [providerUserId]);

  return null;
}

/** Registers mother push tokens and listens for doctor accept/decline decisions over realtime. */
function MotherBookingSync() {
  const motherUserId = useAuthStore((s) =>
    s.session && s.profile?.onboarding_completed && s.profile?.role !== 'provider'
      ? (s.user?.id ?? null)
      : null
  );
  const registeredFor = useRef<string | null>(null);
  const notifiedDecisions = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!motherUserId || !isSupabaseConfigured) return;

    if (registeredFor.current !== motherUserId) {
      registeredFor.current = motherUserId;
      notifiedDecisions.current.clear();
      void (async () => {
        await ensureNotificationPermissions();
        await ensureBookingChannel();
        await registerForServerPush();
        await syncAllReminders(motherUserId, { force: true });
      })();
    }

    const channel = supabase
      .channel(`mother-appointments:${motherUserId}:${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'appointments',
          filter: `user_id=eq.${motherUserId}`,
        },
        (payload) => {
          const next = payload.new as {
            id?: string;
            title?: string | null;
            status?: string;
            payment_status?: string;
            scheduled_at?: string;
            visit_mode?: string | null;
            rejection_reason?: string | null;
            cancelled_by?: 'patient' | 'provider' | null;
          };
          const prev = payload.old as { status?: string };
          void queryClient.invalidateQueries({ queryKey: ['mother', 'visits-badge', motherUserId] });
          if (!next.id || !next.status || !next.scheduled_at) return;
          // Only notify on an actual status transition; ignore payment_reference / payment_status updates on awaiting_payment.
          if (prev.status === next.status) return;
          // Keeps appointment reminders (including the 10-minute one) in step with every status change.
          void syncAllReminders(motherUserId, { force: true });
          if (next.status === 'awaiting_payment' && next.payment_status === 'pending') return;
          const isProviderCancel = next.status === 'cancelled' && next.cancelled_by === 'provider';
          if (
            next.status !== 'awaiting_payment' &&
            next.status !== 'scheduled' &&
            next.status !== 'rejected' &&
            !isProviderCancel
          ) {
            return;
          }
          const key = `${next.id}:${next.status}`;
          if (notifiedDecisions.current.has(key)) return;
          notifiedDecisions.current.add(key);

          void notifyBookingDecisionLocally({
            id: next.id,
            title: next.title,
            status: next.status,
            scheduled_at: next.scheduled_at,
            visit_mode: next.visit_mode,
            rejection_reason: next.rejection_reason,
            cancelled_by: next.cancelled_by,
            payment_status: next.payment_status,
          }).catch(() => undefined);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [motherUserId]);

  return null;
}

function AppRealtimeSync() {
  useAppRealtimeSync();
  return null;
}

export default function RootLayout() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const setSession = useAuthStore((s) => s.setSession);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const hydrateFromCache = usePregnancyStore((s) => s.hydrateFromCache);
  const [booted, setBooted] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);
  const hideSplash = useCallback(() => setSplashVisible(false), []);

  useEffect(() => {
    void (async () => {
      try {
        await hydrateFromCache();
        await bootstrap();
      } finally {
        setBooted(true);
      }
    })();

    if (!isSupabaseConfigured) return;

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
        void refreshProfile();
      }
    });

    return () => data.subscription.unsubscribe();
  }, [bootstrap, hydrateFromCache, refreshProfile, setSession]);

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <AuthGate>
        <NotificationRouter />
        <AppRealtimeSync />
        <ProviderPushSync />
        <MotherBookingSync />
        <ReminderSync />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.cream },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="welcome" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="pregnancy" />
          <Stack.Screen name="journey" />
          <Stack.Screen name="check-in" />
          <Stack.Screen name="doctors" />
          <Stack.Screen name="doctor" />
          <Stack.Screen name="chat" />
          <Stack.Screen name="payment-complete" />
          <Stack.Screen name="hospital" />
          <Stack.Screen name="sos" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="omugwo" />
          <Stack.Screen name="baby-care" />
          <Stack.Screen name="cycle" options={{ headerShown: false, title: 'Cycle' }} />
          <Stack.Screen name="birth-prep" />
          <Stack.Screen name="caregiver" />
          <Stack.Screen name="anc" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="provider" />
          <Stack.Screen name="+not-found" />
        </Stack>
      </AuthGate>
      <AppAlertHost />
      {splashVisible && <BrandSplash ready={booted} onFinish={hideSplash} />}
    </QueryClientProvider>
  );
}
