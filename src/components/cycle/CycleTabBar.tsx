import { Pressable, Text as RNText, StyleSheet, View } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cycle as C } from '@/constants/cycleDesign';
import { useCycleSnapshot } from '@/features/cycle/hooks';
import { localDateKey } from '@/lib/cycle/dates';

const BURGUNDY = '#8A1538';
const INACTIVE = '#7D6B78';
const MAIN_HOME = '/(tabs)';

type Tab = {
  path: string;
  label: string;
  ios: SFSymbol;
  iosFocused: SFSymbol;
  android: string;
  /** Leaves the cycle stack and returns to the main Nneka home screen. */
  leavesCycle?: boolean;
};

const LEFT_TABS: Tab[] = [
  {
    path: MAIN_HOME,
    label: 'Home',
    ios: 'house',
    iosFocused: 'house.fill',
    android: 'home',
    leavesCycle: true,
  },
  { path: '/cycle', label: 'Today', ios: 'sun.max', iosFocused: 'sun.max.fill', android: 'wb_sunny' },
  { path: '/cycle/calendar', label: 'Calendar', ios: 'calendar', iosFocused: 'calendar', android: 'calendar_month' },
];

const RIGHT_TABS: Tab[] = [
  { path: '/cycle/insights', label: 'Insights', ios: 'chart.bar', iosFocused: 'chart.bar.fill', android: 'insights' },
  { path: '/cycle/learn', label: 'Learn', ios: 'book', iosFocused: 'book.fill', android: 'auto_stories' },
];

export const CYCLE_TABS: Tab[] = [...LEFT_TABS.filter((t) => !t.leavesCycle), ...RIGHT_TABS];

export function isCycleTabPath(pathname: string) {
  return CYCLE_TABS.some((t) => t.path === pathname);
}

function goMainHome(router: ReturnType<typeof useRouter>) {
  if (router.canDismiss()) router.dismissTo(MAIN_HOME as Href);
  else router.replace(MAIN_HOME as Href);
}

/** Bottom menu for Cycle, with Home back to the main app and a centre Log action. */
export function CycleTabBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { data: s } = useCycleSnapshot();

  const open = (tab: Tab) => {
    if (tab.leavesCycle) {
      goMainHome(router);
      return;
    }
    if (tab.path === pathname) return;
    if (tab.path === '/cycle') router.dismissTo('/cycle');
    else if (pathname === '/cycle') router.push(tab.path as Href);
    else router.replace(tab.path as Href);
  };

  const logToday = () => router.push(`/cycle/day/${s?.today ?? localDateKey(new Date())}`);

  const renderTab = (t: Tab) => {
    const focused = !t.leavesCycle && t.path === pathname;
    return (
      <Pressable
        key={t.path}
        onPress={() => open(t)}
        style={styles.tab}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={t.leavesCycle ? 'Home, return to main screen' : t.label}
      >
        <SymbolView
          name={{
            ios: focused ? t.iosFocused : t.ios,
            android: t.android as never,
            web: t.android as never,
          }}
          tintColor={focused ? BURGUNDY : INACTIVE}
          size={20}
        />
        <RNText
          style={[styles.label, focused && styles.labelActive]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {t.label}
        </RNText>
      </Pressable>
    );
  };

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom - 6, 8) }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {LEFT_TABS.map(renderTab)}
        <Pressable
          onPress={logToday}
          accessibilityRole="button"
          accessibilityLabel="Log today"
          accessibilityHint="Log your period, symptoms, mood and more for today"
          style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
        >
          <SymbolView
            name={{ ios: 'plus.circle.fill', android: 'add_circle', web: 'add_circle' }}
            tintColor={BURGUNDY}
            size={22}
          />
          <RNText style={[styles.label, styles.logLabel]}>Log</RNText>
        </Pressable>
        {RIGHT_TABS.map(renderTab)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: C.pageBg, paddingHorizontal: 8, paddingTop: 6 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.white,
    borderRadius: 26,
    height: 66,
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: '#F1E3E8',
    shadowColor: '#5A0A23',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 0 },
  pressed: { opacity: 0.85 },
  label: { fontSize: 10, lineHeight: 13, fontWeight: '500', color: INACTIVE },
  labelActive: { color: BURGUNDY, fontWeight: '700' },
  logLabel: { color: BURGUNDY, fontWeight: '700' },
});
