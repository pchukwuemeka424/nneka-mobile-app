import type { ComponentProps } from 'react';
import { Pressable, Text as RNText, StyleSheet, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { home as C } from '@/constants/homeDesign';
import { tones } from '@/constants/theme';
import { listAppointments } from '@/features/appointments/api';
import { useAuthStore } from '@/stores/authStore';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
type AndroidIcon = 'home' | 'auto_stories' | 'calendar_month' | 'grid_view';

const TAB_META: Record<string, { label: string; ios: SFSymbol; iosFocused: SFSymbol; android: AndroidIcon }> = {
  index: { label: 'Home', ios: 'house', iosFocused: 'house.fill', android: 'home' },
  pregnancy: { label: 'Learn', ios: 'book', iosFocused: 'book.fill', android: 'auto_stories' },
  care: { label: 'Visits', ios: 'calendar', iosFocused: 'calendar', android: 'calendar_month' },
  profile: {
    label: 'More',
    ios: 'square.grid.2x2',
    iosFocused: 'square.grid.2x2.fill',
    android: 'grid_view',
  },
};

const INACTIVE = '#3A2A33';

function NnekaTabBar({ state, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const { data: visitsBadge = 0 } = useQuery({
    queryKey: ['mother', 'visits-badge', userId],
    queryFn: async () => {
      if (!userId) return 0;
      const list = await listAppointments(userId);
      return list.filter((a) => a.status === 'awaiting_payment' || a.status === 'requested').length;
    },
    enabled: !!userId,
    refetchInterval: 60_000,
  });

  const renderTab = (routeIndex: number) => {
    const route = state.routes[routeIndex];
    const meta = TAB_META[route.name];
    if (!meta) return null;
    const focused = state.index === routeIndex;
    const badge = route.name === 'care' ? visitsBadge : 0;
    const onPress = () => {
      if (!focused) navigateToTab(route.key);
    };
    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        style={styles.tab}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={badge > 0 ? `${meta.label}, ${badge} pending` : meta.label}
      >
        <View style={[styles.iconPill, focused && styles.iconPillActive]}>
          <SymbolView
            name={{ ios: focused ? meta.iosFocused : meta.ios, android: meta.android, web: meta.android }}
            tintColor={focused ? C.white : INACTIVE}
            size={22}
          />
          {badge > 0 ? (
            <View style={styles.badge}>
              <RNText style={styles.badgeText}>{badge > 9 ? '9+' : badge}</RNText>
            </View>
          ) : null}
        </View>
        <RNText style={[styles.label, focused && styles.labelActive]}>{meta.label}</RNText>
      </Pressable>
    );
  };

  const indexes = state.routes.map((_, i) => i).filter((i) => TAB_META[state.routes[i].name]);
  const left = indexes.slice(0, 2);
  const right = indexes.slice(2);

  const bottomPad = Math.max(insets.bottom - 8, 8);

  return (
    <View style={[styles.wrap, { paddingBottom: bottomPad }]}>
      <View style={styles.bar}>
        {left.map(renderTab)}
        <View style={styles.tab}>
          <Pressable
            onPress={() => router.push('/check-in')}
            style={({ pressed }) => [styles.plus, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
            accessibilityLabel="Daily check-in"
          >
            <SymbolView
              name={{ ios: 'plus', android: 'add', web: 'add' }}
              tintColor={C.white}
              size={24}
              weight="semibold"
            />
          </Pressable>
        </View>
        {right.map(renderTab)}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <NnekaTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="pregnancy" options={{ title: 'Learn' }} />
      <Tabs.Screen name="care" options={{ title: 'Visits' }} />
      <Tabs.Screen name="profile" options={{ title: 'More' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: C.pageBg, paddingHorizontal: 10, paddingTop: 6 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.tabBarBg,
    borderRadius: 24,
    height: 64,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: '#F1E3E8',
    shadowColor: '#5A0A23',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  iconPill: {
    width: 62,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: { backgroundColor: C.maroon },
  badge: {
    position: 'absolute',
    top: -4,
    right: 8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: tones.danger.fg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: C.tabBarBg,
  },
  badgeText: { fontSize: 10, lineHeight: 12, fontWeight: '800', color: C.white },
  label: { fontSize: 12, lineHeight: 15, fontWeight: '500', color: INACTIVE },
  labelActive: { color: C.maroon, fontWeight: '700' },
  plus: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginTop: -18,
    backgroundColor: C.maroon,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: C.tabBarBg,
    shadowColor: '#5A0A23',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
});
