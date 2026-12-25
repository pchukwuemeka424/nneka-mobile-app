import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { format, isToday, isTomorrow, parseISO } from 'date-fns';

import { Icon, type IconSpec } from '@/components/ui';
import { brand, cardShadow, tones, type ToneName } from '@/constants/theme';
import { doctorInitials, VISIT_MODE_LABELS } from '@/features/doctors/api';
import type { ProviderBookingRow, VisitMode } from '@/types/database';

const AVATAR_TONES: ToneName[] = ['plum', 'amber', 'green', 'teal', 'rose'];

function toneFor(seed: string): ToneName {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function bookingDayLabel(iso: string) {
  const date = parseISO(iso);
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  return format(date, 'EEE d MMM');
}

export const bookingTime = (iso: string) => format(parseISO(iso), 'h:mm a');

export function Avatar({ name, size = 40, tone }: { name: string; size?: number; tone?: ToneName }) {
  const t = tones[tone ?? toneFor(name)];
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg }]}>
      <RNText style={[styles.avatarText, { color: t.fg, fontSize: size * 0.36 }]}>{doctorInitials(name)}</RNText>
    </View>
  );
}

/** Header for tab-level screens, which have no back button. */
export function TabHeader({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return (
    <View style={styles.tabHeader}>
      <View style={styles.flex}>
        {eyebrow ? <RNText style={styles.eyebrow}>{eyebrow}</RNText> : null}
        <RNText style={styles.tabTitle}>{title}</RNText>
      </View>
      {right}
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  dot = false,
  badge,
  size = 44,
}: {
  icon: IconSpec;
  label: string;
  onPress: () => void;
  dot?: boolean;
  badge?: number;
  size?: number;
}) {
  const showBadge = typeof badge === 'number' && badge > 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconBtn,
        { width: size, height: size, borderRadius: size / 2 },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} color={brand.burgundy} size={size > 40 ? 19 : 17} />
      {showBadge ? (
        <View style={styles.iconBadge}>
          <RNText style={styles.iconBadgeText}>{badge > 9 ? '9+' : badge}</RNText>
        </View>
      ) : dot ? (
        <View style={[styles.dot, size <= 40 && styles.dotCompact]} />
      ) : null}
    </Pressable>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <RNText style={styles.sectionTitle}>{title}</RNText>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" style={styles.sectionActionRow}>
          <RNText style={styles.sectionAction}>{action}</RNText>
          <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} color={brand.burgundy} size={12} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function QuickAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: IconSpec;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label.replace('\n', ' ')}
      style={({ pressed }) => [styles.quick, pressed && styles.pressed]}
    >
      <Icon name={icon} color={brand.burgundy} size={26} />
      <RNText style={styles.quickLabel}>{label}</RNText>
    </Pressable>
  );
}

export function GlanceTile({
  label,
  value,
  icon,
  background,
  iconColor,
  onPress,
}: {
  label: string;
  value: number | string;
  icon: IconSpec;
  background: string;
  iconColor: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => [styles.glance, { backgroundColor: background }, pressed && styles.pressed]}
    >
      <View style={styles.glanceIcon}>
        <Icon name={icon} color={iconColor} size={16} />
      </View>
      <View style={styles.flex}>
        <RNText style={styles.glanceValue}>{value}</RNText>
        <RNText style={styles.glanceLabel} numberOfLines={1}>
          {label}
        </RNText>
      </View>
    </Pressable>
  );
}

export function StatTile({
  label,
  value,
  icon,
  tone,
  onPress,
}: {
  label: string;
  value: number | string;
  icon: IconSpec;
  tone: ToneName;
  onPress?: () => void;
}) {
  const t = tones[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
    >
      <View style={[styles.statIcon, { backgroundColor: t.bg }]}>
        <Icon name={icon} color={t.fg} size={20} />
      </View>
      <RNText style={styles.statLabel}>{label}</RNText>
      <RNText style={[styles.statValue, { color: t.fg }]}>{value}</RNText>
    </Pressable>
  );
}

const MODE_META: Record<VisitMode, { icon: IconSpec; tone: ToneName }> = {
  video: { icon: { ios: 'video.fill', android: 'videocam' }, tone: 'plum' },
  in_person: { icon: { ios: 'mappin.and.ellipse', android: 'location_on' }, tone: 'green' },
};

export function ModeChip({ mode }: { mode: VisitMode | null }) {
  if (!mode) return null;
  const meta = MODE_META[mode];
  const t = tones[meta.tone];
  return (
    <View style={[styles.chip, { backgroundColor: t.bg }]}>
      <Icon name={meta.icon} color={t.fg} size={11} />
      <RNText style={[styles.chipText, { color: t.fg }]}>{mode === 'video' ? 'Video' : 'In-person'}</RNText>
    </View>
  );
}

/** A white card that groups rows with hairline dividers. */
export function Panel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

export function AppointmentRow({
  booking,
  onPress,
  right,
  last = false,
}: {
  booking: ProviderBookingRow;
  onPress?: () => void;
  right?: ReactNode;
  last?: boolean;
}) {
  const name = booking.patient_name ?? 'Patient';
  const meta = [
    bookingDayLabel(booking.scheduled_at),
    booking.duration_minutes ? `${booking.duration_minutes} min` : null,
    booking.visit_mode ? VISIT_MODE_LABELS[booking.visit_mode] : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${name}, ${meta}, ${bookingTime(booking.scheduled_at)}`}
      style={({ pressed }) => [styles.apptRow, !last && styles.divider, pressed && styles.pressed]}
    >
      <Avatar name={name} size={40} />
      <View style={styles.flex}>
        <RNText style={styles.apptName} numberOfLines={1}>
          {name}
        </RNText>
        <RNText style={styles.apptMeta} numberOfLines={1}>
          {meta}
        </RNText>
      </View>
      {right ?? (
        <View style={styles.apptRight}>
          <RNText style={styles.apptTime}>{bookingTime(booking.scheduled_at)}</RNText>
          <ModeChip mode={booking.visit_mode} />
        </View>
      )}
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.segmentItem, on && styles.segmentItemOn]}
          >
            <RNText style={[styles.segmentText, on && styles.segmentTextOn]}>{o.label}</RNText>
            {o.count ? (
              <View style={[styles.segmentCount, on && styles.segmentCountOn]}>
                <RNText style={[styles.segmentCountText, on && styles.segmentCountTextOn]}>{o.count}</RNText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '800' },
  tabHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: brand.muted,
    marginBottom: 2,
  },
  tabTitle: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: brand.burgundyDeep, letterSpacing: -0.4 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  dot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: tones.danger.fg,
    borderWidth: 1.5,
    borderColor: brand.white,
  },
  dotCompact: { top: 8, right: 9, width: 8, height: 8 },
  iconBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: tones.danger.fg,
    borderWidth: 1.5,
    borderColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeText: { fontSize: 10, fontWeight: '800', color: brand.white },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: brand.burgundyDeep },
  sectionActionRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionAction: { fontSize: 14, fontWeight: '700', color: brand.burgundy },
  quick: {
    flex: 1,
    minHeight: 82,
    backgroundColor: '#FDECEF',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  quickLabel: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
    color: brand.burgundyDeep,
    textAlign: 'center',
  },
  glance: {
    flex: 1,
    minHeight: 70,
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  glanceIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glanceValue: { fontSize: 22, lineHeight: 26, fontWeight: '800', color: brand.burgundyDeep },
  glanceLabel: { fontSize: 11.5, lineHeight: 15, fontWeight: '600', color: brand.muted },
  stat: {
    flex: 1,
    minHeight: 124,
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 16,
    gap: 6,
    ...cardShadow,
  },
  statIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  statLabel: { fontSize: 14, fontWeight: '600', color: brand.ink },
  statValue: { fontSize: 28, lineHeight: 32, fontWeight: '800' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  chipText: { fontSize: 11.5, fontWeight: '700' },
  panel: {
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    paddingHorizontal: 14,
    ...cardShadow,
  },
  apptRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: brand.border },
  apptName: { fontSize: 15, fontWeight: '700', color: brand.ink },
  apptMeta: { fontSize: 12.5, color: brand.muted, marginTop: 2 },
  apptRight: { alignItems: 'flex-end', gap: 5 },
  apptTime: { fontSize: 13.5, fontWeight: '700', color: brand.burgundyDeep },
  segment: {
    flexDirection: 'row',
    backgroundColor: brand.sand,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: 11,
  },
  segmentItemOn: { backgroundColor: brand.white, ...cardShadow },
  segmentText: { fontSize: 13.5, fontWeight: '600', color: brand.muted },
  segmentTextOn: { color: brand.burgundyDeep, fontWeight: '800' },
  segmentCount: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentCountOn: { backgroundColor: brand.burgundy },
  segmentCountText: { fontSize: 11, fontWeight: '800', color: brand.muted },
  segmentCountTextOn: { color: brand.white },
});
