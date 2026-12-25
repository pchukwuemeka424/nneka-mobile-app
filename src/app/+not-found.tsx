import { Link, Stack } from 'expo-router';

import { Button, EmptyState, PageHeader, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen>
        <PageHeader />
        <EmptyState
          icon={{ ios: 'map', android: 'explore_off' }}
          title="Screen not found"
          description="This page isn’t part of Nneka. Let’s get you back home."
        />
        <Link href="/(tabs)" asChild>
          <Button title="Go home" />
        </Link>
      </Screen>
    </>
  );
}
