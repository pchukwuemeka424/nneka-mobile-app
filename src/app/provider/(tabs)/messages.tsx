import { useCallback } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { format, isToday, isYesterday, parseISO } from 'date-fns';

import { Avatar, Panel, TabHeader } from '@/components/doctors/dashboard';
import { EmptyState, LoadingState, Screen, StatusMessage } from '@/components/ui';
import { brand } from '@/constants/theme';
import { useMyConversations } from '@/features/chat/useChatMessages';

function shortTime(iso: string) {
  const date = parseISO(iso);
  if (isToday(date)) return format(date, 'h:mm a');
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'd MMM');
}

export default function ProviderMessages() {
  const router = useRouter();
  const { data = [], isLoading, isRefetching, error, refetch } = useMyConversations();

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

  return (
    <Screen refreshing={isRefetching} onRefresh={() => void refetch()}>
      <TabHeader eyebrow="Doctor" title="Messages" />

      <StatusMessage kind="danger" message={error instanceof Error ? error.message : null} />

      {isLoading ? (
        <LoadingState label="Loading conversations…" />
      ) : data.length === 0 ? (
        <EmptyState
          icon={{ ios: 'bubble.left.and.bubble.right', android: 'chat' }}
          title="No conversations yet"
          description="A chat opens with each mother once you accept her booking."
        />
      ) : (
        <Panel>
          {data.map((c, i) => {
            const name = c.other_name ?? 'Patient';
            const unread = c.unread_count > 0;
            return (
              <Pressable
                key={c.id}
                onPress={() => router.push(`/chat/${c.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`${name}${unread ? `, ${c.unread_count} unread` : ''}`}
                style={({ pressed }) => [styles.row, i < data.length - 1 && styles.divider, pressed && styles.pressed]}
              >
                <Avatar name={name} size={48} />
                <View style={styles.flex}>
                  <View style={styles.topLine}>
                    <RNText style={[styles.name, unread && styles.nameUnread]} numberOfLines={1}>
                      {name}
                    </RNText>
                    <RNText style={[styles.time, unread && styles.timeUnread]}>{shortTime(c.last_message_at)}</RNText>
                  </View>
                  <View style={styles.topLine}>
                    <RNText style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
                      {c.last_message ?? (c.chat_open ? 'Say hello' : 'Awaiting payment')}
                    </RNText>
                    {unread ? (
                      <View style={styles.badge}>
                        <RNText style={styles.badgeText}>{c.unread_count > 9 ? '9+' : c.unread_count}</RNText>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </Panel>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 3 },
  pressed: { opacity: 0.85 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: brand.border },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 15.5, fontWeight: '600', color: brand.ink },
  nameUnread: { fontWeight: '800' },
  time: { fontSize: 12, color: brand.muted },
  timeUnread: { color: brand.burgundy, fontWeight: '700' },
  preview: { flex: 1, fontSize: 13.5, color: brand.muted },
  previewUnread: { color: brand.ink, fontWeight: '600' },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: brand.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: brand.white },
});
