import { useRouter } from 'expo-router';

import { Button, HeroBanner, InfoNote, ListRow, PageHeader, Screen, SectionCard } from '@/components/ui';

export default function ForgotPasswordScreen() {
  const router = useRouter();

  return (
    <Screen>
      <PageHeader eyebrow="Account help" title="Forgot password" />
      <HeroBanner
        tone="blush"
        title="We’ll help you get back in"
        subtitle="Nneka accounts use your phone number and password. There is no email or SMS reset."
        icon={{ ios: 'lock.rotation', android: 'lock_reset' }}
      />
      <SectionCard title="How to reset access" icon={{ ios: 'person.badge.key', android: 'key' }}>
        <ListRow
          icon={{ ios: 'cross.case', android: 'local_hospital' }}
          title="Ask your hospital care team"
          subtitle="They can verify you and reset your access securely."
        />
        <ListRow
          icon={{ ios: 'bubble.left.and.bubble.right', android: 'support_agent' }}
          title="Contact Nneka support"
          subtitle="Share the phone number you registered with."
          last
        />
      </SectionCard>
      <InfoNote>Never share your password with anyone, including people who say they work for Nneka.</InfoNote>
      <Button title="Back to log in" onPress={() => router.replace('/(auth)/login')} />
    </Screen>
  );
}
