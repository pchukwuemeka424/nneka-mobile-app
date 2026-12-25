import { Stack } from 'expo-router';

import { colors } from '@/constants/theme';

export default function CaregiverLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.cream },
      }}
    />
  );
}
