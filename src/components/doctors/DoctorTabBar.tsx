import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import type { Tabs } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { brand, tones } from '@/constants/theme';
import { useMyConversations } from '@/features/chat/useChatMessages';
import { useBookingBuckets, useProviderDashboard } from '@/features/doctors/useProviderDashboard';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_META: Record<string, { label: string; ios: SFSymbol; iosFocused: SFSymbol; android: string }> = {
  index: { label: 'Home', ios: 'house', iosFocused: 'house.fill', android: 'home' },
  schedule: { label: 'Schedule', ios: 'calendar', iosFocused: 'calendar', android: 'calendar_month' },
  patients: { label: 'Patients', ios: 'person.2', iosFocused: 'person.2.fill', android: 'group' },
  messages: {
    label: 'Messages',
    ios: 'bubble.left.and.bubble.right',
    iosFocused: 'bubble.left.and.bubble.right.fill',
    android: 'chat',
  },
  profile: { label: 'Profile', ios: 'person.crop.circle', iosFocused: 'person.crop.circle.fill', android: 'account_circle' },
};

const INACTIVE = '#5B4651';

export function DoctorTabBar({ state, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { data: conversations = [] } = useMyConversations();
  const { data: dashboard } = useProviderDashboard();
  const { requests } = useBookingBuckets(dashboard?.bookings);
  const unread = conversations.reduce((sum, c) => sum + c.unread_count, 0);
  const incoming = requests.length;

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom - 6, 10) }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          const count = route.name === 'messages' ? unread : route.name === 'schedule' ? incoming : 0;
          const badge = count > 0 ? (count > 9 ? '9+' : String(count)) : null;
          return (
            <Pressable
              key={route.key}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              style={styles.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={
                badge
                  ? `${meta.label}, ${count} ${route.name === 'schedule' ? 'incoming' : 'unread'}`
                  : meta.label
              }
            >
              <View style={[styles.pill, focused && styles.pillActive]}>
                <SymbolView
                  name={{
                    ios: focused ? meta.iosFocused : meta.ios,
                    android: meta.android as never,
                    web: meta.android as never,
                  }}
                  tintColor={focused ? brand.white : INACTIVE}
                  size={22}
                />
                <RNText style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
                  {meta.label}
                </RNText>
                {badge ? (
                  <View style={styles.badge}>
                    <RNText style={styles.badgeText}>{badge}</RNText>
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: '#FDF6F7', paddingHorizontal: 14, paddingTop: 6 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: brand.white,
    borderRadius: 28,
    height: 70,
    paddingHorizontal: 8,
    shadowColor: brand.burgundyDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 8,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pill: {
    width: '100%',
    maxWidth: 72,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  pillActive: { backgroundColor: brand.burgundy },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '600', color: INACTIVE },
  labelActive: { color: brand.white, fontWeight: '800' },
  badge: {
    position: 'absolute',
    top: 4,
    right: 12,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: tones.danger.fg,
    borderWidth: 2,
    borderColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: brand.white },
});
