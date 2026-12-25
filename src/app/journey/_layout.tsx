import { Stack } from 'expo-router';

import { J } from '@/components/journey/theme';

export default function JourneyLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: J.bg },
      }}
    />
  );
}
