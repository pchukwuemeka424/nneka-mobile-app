import { Stack } from 'expo-router';

import { home as C } from '@/constants/homeDesign';

export default function SosLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: C.bg },
        animation: 'slide_from_right',
      }}
    />
  );
}
