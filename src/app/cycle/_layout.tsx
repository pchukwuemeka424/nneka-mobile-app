import { View } from 'react-native';
import { Stack, usePathname } from 'expo-router';

import { CycleTabBar, isCycleTabPath } from '@/components/cycle/CycleTabBar';
import { cycle as C } from '@/constants/cycleDesign';

export default function CycleLayout() {
  const pathname = usePathname();

  return (
    <View style={{ flex: 1, backgroundColor: C.pageBg }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.pageBg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Cycle' }} />
        <Stack.Screen name="setup" options={{ title: 'Cycle setup' }} />
        <Stack.Screen name="calendar" options={{ title: 'Period calendar' }} />
        <Stack.Screen name="log-period" options={{ title: 'Log period', presentation: 'modal' }} />
        <Stack.Screen name="day/[date]" options={{ title: 'Daily log', presentation: 'modal' }} />
        <Stack.Screen name="insights" options={{ title: 'Cycle insights' }} />
        <Stack.Screen name="symptoms" options={{ title: 'Premenstrual Syndrome & symptoms' }} />
        <Stack.Screen name="intimacy" options={{ title: 'Sexual activity' }} />
        <Stack.Screen name="body-week" options={{ title: 'Your Body This Week' }} />
        <Stack.Screen name="learn/index" options={{ title: 'Health education' }} />
        <Stack.Screen name="learn/[slug]" options={{ title: 'Article' }} />
        <Stack.Screen name="history" options={{ title: 'Cycle history' }} />
        <Stack.Screen name="delayed" options={{ title: 'Late period' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
        <Stack.Screen name="settings" options={{ title: 'Cycle settings' }} />
        <Stack.Screen name="ask" options={{ title: 'Ask Nneka' }} />
        <Stack.Screen name="reports" options={{ title: 'Health reports' }} />
        <Stack.Screen name="mood" options={{ title: 'Mood diary' }} />
        <Stack.Screen name="feeling" options={{ title: 'How are you feeling?' }} />
        <Stack.Screen name="coach" options={{ title: 'Nutrition & fitness' }} />
      </Stack>
      {isCycleTabPath(pathname) ? <CycleTabBar /> : null}
    </View>
  );
}
