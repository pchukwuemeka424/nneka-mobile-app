import { Stack } from 'expo-router';

import { BC } from '@/components/babyCare/theme';

export default function BabyCareLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: BC.bg },
      }}
    />
  );
}
