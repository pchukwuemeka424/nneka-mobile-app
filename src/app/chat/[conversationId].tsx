import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format, isToday } from 'date-fns';

import { Icon, InfoNote, PageHeader, StatusMessage, Text } from '@/components/ui';
import { brand } from '@/constants/theme';
import { useChatMessages, useMyConversations } from '@/features/chat/useChatMessages';
import { useAuthStore } from '@/stores/authStore';
import type { ChatMessage } from '@/types/database';

function timeLabel(iso: string) {
  const d = new Date(iso);
  return isToday(d) ? format(d, 'h:mm a') : format(d, 'd MMM, h:mm a');
}

export default function ChatThreadScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const userId = useAuthStore((s) => s.user?.id);
  const isProvider = useAuthStore((s) => s.profile?.role === 'provider');
  const conversations = useMyConversations();
  const conversation = conversations.data?.find((c) => c.id === conversationId);
  const { data: messages = [], isLoading, send } = useChatMessages(conversationId);

  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const chatOpen = conversation?.chat_open ?? false;

  const submit = () => {
    const body = draft.trim();
    if (!body || send.isPending) return;
    setError(null);
    send.mutate(body, {
      onSuccess: () => setDraft(''),
      onError: (e) => setError(e instanceof Error ? e.message : 'Message not sent.'),
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <PageHeader
            eyebrow={isProvider ? 'Patient' : 'Doctor'}
            title={conversation?.other_name ?? (isProvider ? 'Patient' : 'Doctor')}
          />
        </View>

        {isLoading ? (
          <ActivityIndicator color={brand.burgundy} style={styles.loader} />
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            ListHeaderComponent={
              <InfoNote style={styles.note}>
                {isProvider
                  ? 'Messages are visible to you and this patient only.'
                  : 'For emergencies, use SOS or go to the nearest hospital — chat replies are not instant.'}
              </InfoNote>
            }
            ListEmptyComponent={<Text style={styles.empty}>Say hello to start the conversation.</Text>}
            renderItem={({ item }) => {
              const mine = item.sender_id === userId;
              return (
                <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                  <Text style={[styles.body, mine && styles.mineText]}>{item.body}</Text>
                  <Text style={[styles.time, mine && styles.mineTime]}>{timeLabel(item.created_at)}</Text>
                </View>
              );
            }}
          />
        )}

        <StatusMessage kind="danger" message={error} />

        {chatOpen ? (
          <View style={styles.composer}>
            <RNTextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Type a message"
              placeholderTextColor={brand.faint}
              style={styles.input}
              multiline
              maxLength={4000}
              accessibilityLabel="Message"
            />
            <Pressable
              onPress={submit}
              disabled={!draft.trim() || send.isPending}
              style={({ pressed }) => [
                styles.send,
                (!draft.trim() || send.isPending) && styles.sendOff,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Send message"
            >
              {send.isPending ? (
                <ActivityIndicator color={brand.white} />
              ) : (
                <Icon name={{ ios: 'paperplane.fill', android: 'send' }} color={brand.white} size={18} />
              )}
            </Pressable>
          </View>
        ) : (
          <InfoNote style={styles.closed}>
            Chat unlocks once payment for this appointment is confirmed.
          </InfoNote>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: brand.page },
  flex: { flex: 1 },
  header: { paddingHorizontal: 16 },
  loader: { marginTop: 24 },
  list: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  note: { marginBottom: 8 },
  empty: { textAlign: 'center', color: brand.muted, fontSize: 14, marginTop: 24 },
  bubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: brand.burgundy, borderBottomRightRadius: 4 },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.border,
    borderBottomLeftRadius: 4,
  },
  body: { fontSize: 15, lineHeight: 21, color: brand.ink },
  mineText: { color: brand.white },
  time: { fontSize: 11, color: brand.muted, alignSelf: 'flex-end' },
  mineTime: { color: 'rgba(255,255,255,0.75)' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: brand.border,
    backgroundColor: brand.white,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: brand.border,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
    color: brand.ink,
    backgroundColor: brand.page,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: brand.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
  closed: { margin: 12 },
});
