import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';
import type {
  JourneyRoadmap,
  RoadmapNode,
  RoadmapNodeStatus,
} from '@/features/journey/roadmap';
import { formatFriendlyDateTime } from '@/lib/format';
import type { Appointment } from '@/types/database';

import { J } from './theme';

export function VisitsTimeline({
  roadmap,
  loading,
  loadError,
  busyApptId,
  onRetry,
  onMarkAttended,
  onOpen,
  onAddVisit,
}: {
  roadmap: JourneyRoadmap;
  loading: boolean;
  loadError: string | null;
  busyApptId: string | null;
  onRetry: () => void;
  onMarkAttended: (appt: Appointment) => void;
  onOpen: (href: string) => void;
  onAddVisit: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>Antenatal visits</Text>
        <Pressable onPress={onAddVisit} hitSlop={10} accessibilityRole="button">
          <Text style={styles.link}>Manage</Text>
        </Pressable>
      </View>

      {roadmap.missedCount > 0 ? (
        <View style={styles.missedBanner}>
          <View style={styles.missedHeader}>
            <SymbolView
              name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
              tintColor={J.sos}
              size={18}
            />
            <Text style={styles.missedTitle}>
              {roadmap.missedCount === 1
                ? '1 missed visit needs an update'
                : `${roadmap.missedCount} missed visits need an update`}
            </Text>
          </View>
          {roadmap.missedAppointments.slice(0, 2).map((appt) => (
            <View key={appt.id} style={styles.missedRow}>
              <View style={styles.flex}>
                <Text style={styles.missedApptTitle}>{appt.title}</Text>
                <Text style={styles.missedApptMeta}>
                  {formatFriendlyDateTime(appt.scheduled_at)}
                </Text>
              </View>
              <Pressable
                onPress={() => onMarkAttended(appt)}
                disabled={busyApptId === appt.id}
                style={({ pressed }) => [styles.missedBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Mark ${appt.title} attended`}
              >
                {busyApptId === appt.id ? (
                  <ActivityIndicator color={J.white} />
                ) : (
                  <Text style={styles.missedBtnText}>I went</Text>
                )}
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={J.maroon} style={styles.loader} />
      ) : loadError ? (
        <Pressable onPress={onRetry} style={styles.errorCard} accessibilityRole="button">
          <Text style={styles.errorText}>{loadError}</Text>
          <Text style={styles.retryText}>Tap to try again</Text>
        </Pressable>
      ) : (
        <View>
          {roadmap.nodes.map((node, index) => (
            <TimelineRow
              key={node.id}
              node={node}
              isFirst={index === 0}
              isLast={index === roadmap.nodes.length - 1}
              onPress={() => onOpen(node.href)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function TimelineRow({
  node,
  isFirst,
  isLast,
  onPress,
}: {
  node: RoadmapNode;
  isFirst: boolean;
  isLast: boolean;
  onPress: () => void;
}) {
  const isCompleted = node.status === 'completed';
  const badge = timelineBadge(node.status);

  return (
    <View style={styles.row}>
      <View style={styles.rail}>
        <View style={[styles.railTop, isFirst && styles.railHidden]} />
        {isCompleted ? (
          <View style={styles.dotDone}>
            <SymbolView
              name={{ ios: 'checkmark', android: 'check', web: 'check' }}
              tintColor={J.white}
              size={12}
              weight="bold"
            />
          </View>
        ) : (
          <View style={[styles.dotHollow, node.status === 'current' && styles.dotCurrent]} />
        )}
        <View style={[styles.railBottom, isLast && styles.railHidden]} />
      </View>

      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.nodeCard,
          isCompleted && styles.nodeCardDone,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Week ${node.weekNumber}, ${node.title}`}
      >
        <View style={styles.cardIcon}>
          <SymbolView name={timelineIcon(node) as never} tintColor={J.maroon} size={22} />
        </View>
        <View style={styles.cardBody}>
          <View style={styles.cardTop}>
            <Text style={styles.cardWeek}>Week {node.weekNumber}</Text>
            {badge ? (
              <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                <Text style={[styles.badgeText, { color: badge.fg }]}>{badge.label}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.cardSub} numberOfLines={1}>
            {node.appointment
              ? `${node.title} · ${formatFriendlyDateTime(node.appointment.scheduled_at)}`
              : node.title}
          </Text>
        </View>
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          tintColor="#5A4A54"
          size={14}
          weight="semibold"
        />
      </Pressable>
    </View>
  );
}

function timelineBadge(status: RoadmapNodeStatus) {
  if (status === 'completed') return { label: 'Done', bg: J.okBg, fg: J.okFg };
  if (status === 'current') return { label: 'Due soon', bg: J.warnBg, fg: J.warnFg };
  if (status === 'missed') return { label: 'Missed', bg: '#FDEAE8', fg: J.sos };
  return null;
}

function timelineIcon(node: RoadmapNode) {
  if (node.kind === 'milestone') {
    return { ios: 'list.clipboard', android: 'assignment', web: 'assignment' };
  }
  if (node.kind === 'scan') {
    return { ios: 'waveform.path.ecg', android: 'monitor_heart', web: 'monitor_heart' };
  }
  return { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' };
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  flex: { flex: 1 },
  pressed: { opacity: 0.88 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: J.maroon, fontSize: 18, fontWeight: '800' },
  link: { color: J.maroon, fontSize: 14, fontWeight: '700' },
  loader: { marginVertical: 20 },

  row: { flexDirection: 'row', alignItems: 'stretch', gap: 10 },
  rail: { width: 26, alignItems: 'center' },
  railTop: { width: 2, height: 20, backgroundColor: '#D9BCC9' },
  railBottom: { width: 2, flex: 1, backgroundColor: '#D9BCC9' },
  railHidden: { backgroundColor: 'transparent' },
  dotDone: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: J.maroon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotHollow: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: J.white,
    borderWidth: 2,
    borderColor: J.maroon,
    marginVertical: 4,
  },
  dotCurrent: { backgroundColor: J.gold, borderColor: J.gold },
  nodeCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: J.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: '#F2E7EC',
  },
  nodeCardDone: { backgroundColor: '#F2F8EE', borderColor: '#E3EFE0' },
  cardIcon: { width: 28, alignItems: 'center' },
  cardBody: { flex: 1, gap: 3 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardWeek: { color: J.maroon, fontSize: 15.5, fontWeight: '800' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: 11.5, fontWeight: '700' },
  cardSub: { color: J.ink, fontSize: 13.5, lineHeight: 18 },

  missedBanner: {
    backgroundColor: J.sosSoft,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: J.sosBorder,
    padding: 12,
    gap: 8,
  },
  missedHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  missedTitle: { color: J.sos, fontSize: 14, fontWeight: '800', flex: 1 },
  missedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: J.white,
    borderRadius: 12,
    padding: 10,
  },
  missedApptTitle: { color: J.ink, fontSize: 14, fontWeight: '700' },
  missedApptMeta: { color: J.muted, fontSize: 12 },
  missedBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: J.sos,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missedBtnText: { color: J.white, fontSize: 13, fontWeight: '700' },
  errorCard: {
    backgroundColor: J.sosSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: J.sosBorder,
    padding: 14,
    gap: 4,
  },
  errorText: { color: J.sos, fontSize: 14 },
  retryText: { color: J.maroon, fontSize: 14, fontWeight: '700' },
});
