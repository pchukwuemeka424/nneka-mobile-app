import { Stack } from 'expo-router';

import { brand } from '@/constants/theme';

export default function ProviderLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#FDF6F7' },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="availability" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="earnings" />
      <Stack.Screen name="bank-account" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}
