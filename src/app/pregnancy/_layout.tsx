import { Stack } from 'expo-router';

import { colors } from '@/constants/theme';

export default function PregnancyLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.white },
      }}
    />
  );
}
