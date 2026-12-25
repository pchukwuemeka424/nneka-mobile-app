import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatDistanceToNow, parseISO } from 'date-fns';

import { appAlert, EmptyState, Icon, LoadingState, PageHeader, Screen } from '@/components/ui';
import { brand, cardShadow, tones } from '@/constants/theme';
import type { AppNotification, NotificationTone } from '@/features/notifications/useNotifications';

const TONE_STYLE: Record<NotificationTone, { bg: string; fg: string }> = {
  danger: { bg: '#FDE8EE', fg: tones.danger.fg },
  amber: { bg: tones.amber.bg, fg: tones.amber.fg },
  rose: { bg: '#F6DCE3', fg: brand.burgundy },
  teal: { bg: '#E7F6EE', fg: '#2A8A62' },
  info: { bg: '#EAF1FB', fg: '#2F5E9E' },
};

function relativeTime(iso: string) {
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) return '';
  return formatDistanceToNow(d, { addSuffix: true });
}

type Props = {
  items: AppNotification[];
  unreadCount: number;
  isLoading: boolean;
  isRefetching: boolean;
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
};

export function NotificationListScreen({
  items,
  unreadCount,
  isLoading,
  isRefetching,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onClearAll,
  emptyTitle = "You're all caught up",
  emptyDescription = 'Updates about your appointments, payments and messages will appear here.',
}: Props) {
  const router = useRouter();
  const unread = items.filter((i) => i.unread);
  const earlier = items.filter((i) => !i.unread);

  const handlePress = (item: AppNotification) => {
    onMarkRead(item.id);
    router.push(item.href);
  };

  const handleClearAll = () => {
    appAlert(
      'Clear all notifications?',
      'This will remove all notifications from your list.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear all', style: 'destructive', onPress: onClearAll },
      ],
      { tone: 'danger' }
    );
  };

  return (
    <Screen
      refreshing={isRefetching}
      onRefresh={onRefresh}
      style={styles.page}
      contentStyle={styles.content}
    >
      <PageHeader
        title="Notifications"
        subtitle={
          unreadCount > 0
            ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
            : 'All caught up'
        }
        right={
          items.length > 0 ? (
            <View style={styles.headerActions}>
              {unreadCount > 0 ? (
                <Pressable
                  onPress={onMarkAllRead}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Mark all notifications as read"
                  style={({ pressed }) => [styles.markAllBtn, pressed && styles.pressed]}
                >
                  <RNText style={styles.markAllText}>Mark read</RNText>
                </Pressable>
              ) : null}
              <Pressable
                onPress={handleClearAll}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear all notifications"
                style={({ pressed }) => [styles.clearAllBtn, pressed && styles.pressed]}
              >
                <RNText style={styles.clearAllText}>Clear all</RNText>
              </Pressable>
            </View>
          ) : undefined
        }
      />

      {isLoading ? (
        <LoadingState label="Loading notifications…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={{ ios: 'bell.slash', android: 'notifications_off' }}
          title={emptyTitle}
          description={emptyDescription}
        />
      ) : (
        <View style={styles.sections}>
          {unread.length > 0 ? (
            <View style={styles.section}>
              <RNText style={styles.sectionTitle}>New</RNText>
              <View style={styles.card}>
                {unread.map((item, idx) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    last={idx === unread.length - 1}
                    onPress={() => handlePress(item)}
                    onDelete={() => onDelete(item.id)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {earlier.length > 0 ? (
            <View style={styles.section}>
              <RNText style={styles.sectionTitle}>Earlier</RNText>
              <View style={styles.card}>
                {earlier.map((item, idx) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    last={idx === earlier.length - 1}
                    onPress={() => handlePress(item)}
                    onDelete={() => onDelete(item.id)}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

function NotificationRow({
  item,
  last,
  onPress,
  onDelete,
}: {
  item: AppNotification;
  last: boolean;
  onPress: () => void;
  onDelete: () => void;
}) {
  const tone = TONE_STYLE[item.tone];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.body}`}
      style={({ pressed }) => [
        styles.row,
        item.unread && styles.rowUnread,
        !last && styles.rowDivider,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: tone.bg }]}>
        <Icon name={item.icon} color={tone.fg} size={20} />
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <RNText style={styles.rowTitle}>{item.title}</RNText>
          <View style={styles.rowTopRight}>
            {item.unread ? <View style={styles.unreadDot} /> : null}
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Delete notification: ${item.title}`}
              style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
            >
              <Icon name={{ ios: 'trash', android: 'delete' }} color={brand.muted} size={15} />
            </Pressable>
          </View>
        </View>
        <RNText style={styles.rowText}>{item.body}</RNText>
        <View style={styles.rowFooter}>
          <RNText style={styles.rowTime}>{relativeTime(item.timestamp)}</RNText>
          {item.actionLabel ? <RNText style={styles.rowAction}>{item.actionLabel} →</RNText> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: '#FDF6F7' },
  content: { gap: 14, paddingBottom: 28 },
  pressed: { opacity: 0.85 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  markAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F6DCE3',
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: brand.burgundy },
  clearAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FDE8EE',
  },
  clearAllText: { fontSize: 12, fontWeight: '700', color: tones.danger.fg },
  sections: { gap: 18 },
  section: { gap: 8 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: brand.white,
    borderRadius: 18,
    overflow: 'hidden',
    ...cardShadow,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowUnread: { backgroundColor: '#FFF9FA' },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#F3E5E8' },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  rowBody: { flex: 1, gap: 4 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  rowTopRight: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2 },
  rowTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: brand.burgundyDeep },
  deleteBtn: {
    padding: 4,
    borderRadius: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F2701E',
  },
  rowText: { fontSize: 13.5, lineHeight: 18.5, color: brand.ink },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  rowTime: { fontSize: 12, color: brand.muted, fontWeight: '500' },
  rowAction: { fontSize: 12.5, fontWeight: '700', color: brand.burgundy },
});
