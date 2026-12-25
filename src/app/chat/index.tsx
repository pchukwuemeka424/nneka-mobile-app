import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import {
  EmptyState,
  ListRow,
  LoadingState,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  Text,
} from '@/components/ui';
import { brand } from '@/constants/theme';
import { useMyConversations } from '@/features/chat/useChatMessages';
import { formatFriendlyDateTime } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';

export default function ChatListScreen() {
  const router = useRouter();
  const isProvider = useAuthStore((s) => s.profile?.role === 'provider');
  const { data = [], isLoading, error, refetch } = useMyConversations();

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

  return (
    <Screen>
      <PageHeader eyebrow={isProvider ? 'Doctor' : 'Care'} title="Messages" />

      <StatusMessage kind="danger" message={error instanceof Error ? error.message : null} />

      {isLoading ? (
        <LoadingState label="Loading conversations…" />
      ) : data.length === 0 ? (
        <EmptyState
          icon={{ ios: 'bubble.left.and.bubble.right', android: 'chat' }}
          title="No conversations yet"
          description={
            isProvider
              ? 'A conversation opens when you accept a booking.'
              : 'Chat opens once a doctor accepts your booking.'
          }
        />
      ) : (
        <SectionCard>
          {data.map((c, index) => (
            <ListRow
              key={c.id}
              icon={{ ios: isProvider ? 'person.fill' : 'stethoscope', android: isProvider ? 'person' : 'stethoscope' }}
              title={c.other_name ?? (isProvider ? 'Patient' : 'Doctor')}
              subtitle={`${c.last_message ?? 'No messages yet'} · ${formatFriendlyDateTime(c.last_message_at)}`}
              right={
                c.unread_count ? (
                  <View style={styles.unread}>
                    <Text style={styles.unreadText}>{c.unread_count}</Text>
                  </View>
                ) : undefined
              }
              onPress={() => router.push(`/chat/${c.id}`)}
              last={index === data.length - 1}
            />
          ))}
        </SectionCard>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  unread: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: brand.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: brand.white, fontSize: 12, fontWeight: '800' },
});
