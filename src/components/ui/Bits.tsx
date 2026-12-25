/**
 * Small reusable pieces shared by inner screens: bullet lists, notes, badges, list rows,
 * choice pills, checklist rows and inline status messages.
 */

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconSpec } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { brand, tones, type ToneName } from '@/constants/theme';

export function BodyText({ children, muted = true }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[styles.body, !muted && { color: brand.ink }]}>{children}</Text>;
}

/** A labelled block inside a card, e.g. "Hormones" followed by its paragraph. */
export function LabeledText({ label, children, tone }: { label: string; children: ReactNode; tone?: ToneName }) {
  return (
    <View style={styles.labeled}>
      <Text style={[styles.label, tone && { color: tones[tone].fg }]}>{label}</Text>
      <Text style={styles.body}>{children}</Text>
    </View>
  );
}

export function BulletList({ items, tone = 'rose', icon }: { items: readonly string[]; tone?: ToneName; icon?: IconSpec }) {
  const t = tones[tone];
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}>
          {icon ? (
            <View style={[styles.bulletIcon, { backgroundColor: t.bg }]}>
              <Icon name={icon} color={t.fg} size={11} />
            </View>
          ) : (
            <View style={[styles.dot, { backgroundColor: t.fg }]} />
          )}
          <Text style={[styles.body, styles.flex]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const NOTE_ICONS: Record<'info' | 'warning' | 'danger' | 'success', { tone: ToneName; icon: IconSpec }> = {
  info: { tone: 'neutral', icon: { ios: 'info.circle', android: 'info' } },
  warning: { tone: 'amber', icon: { ios: 'exclamationmark.triangle', android: 'warning' } },
  danger: { tone: 'danger', icon: { ios: 'exclamationmark.octagon', android: 'report' } },
  success: { tone: 'green', icon: { ios: 'checkmark.circle', android: 'check_circle' } },
};

export function InfoNote({
  kind = 'info',
  title,
  children,
  style,
}: {
  kind?: keyof typeof NOTE_ICONS;
  title?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { tone, icon } = NOTE_ICONS[kind];
  const t = tones[tone];
  return (
    <View
      style={[styles.note, { backgroundColor: t.bg, borderColor: t.border }, style]}
      accessibilityRole={kind === 'danger' ? 'alert' : undefined}
    >
      <Icon name={icon} color={t.fg} size={16} />
      <View style={styles.flex}>
        {title ? <Text style={[styles.noteTitle, { color: t.fg }]}>{title}</Text> : null}
        <Text style={styles.noteBody}>{children}</Text>
      </View>
    </View>
  );
}

/** Inline result of an action. Renders nothing without a message. */
export function StatusMessage({ message, kind }: { message: string | null | undefined; kind: 'success' | 'danger' }) {
  if (!message) return null;
  return <InfoNote kind={kind}>{message}</InfoNote>;
}

export function Badge({
  label,
  tone = 'plum',
  icon,
  onDark = false,
  dashed = false,
}: {
  label: string;
  tone?: ToneName;
  icon?: IconSpec;
  onDark?: boolean;
  dashed?: boolean;
}) {
  const t = tones[tone];
  const bg = onDark ? 'rgba(255,255,255,0.16)' : dashed ? 'transparent' : t.bg;
  const fg = onDark ? brand.white : t.fg;
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bg },
        dashed && { borderWidth: 1, borderStyle: 'dashed', borderColor: onDark ? 'rgba(255,255,255,0.6)' : t.fg },
      ]}
    >
      {icon ? <Icon name={icon} color={fg} size={11} /> : null}
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function ListRow({
  title,
  subtitle,
  icon,
  tone = 'plum',
  onPress,
  right,
  last = false,
}: {
  title: string;
  subtitle?: string;
  icon?: IconSpec;
  tone?: ToneName;
  onPress?: () => void;
  right?: ReactNode;
  last?: boolean;
}) {
  const body = (
    <>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: tones[tone].bg }]}>
          <Icon name={icon} color={tones[tone].fg} size={16} />
        </View>
      ) : null}
      <View style={styles.flex}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>
      {right ??
        (onPress ? <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} color={brand.faint} size={14} /> : null)}
    </>
  );
  const rowStyle = [styles.row, !last && styles.rowDivider];
  if (!onPress) return <View style={rowStyle}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => [...rowStyle, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

export function ChoicePills<T extends string | number | undefined>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.pills}>
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <Pressable
            key={opt.label}
            onPress={() => onChange(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            hitSlop={4}
            style={({ pressed }) => [styles.pill, on && styles.pillOn, pressed && styles.pressed]}
          >
            <Text style={[styles.pillText, on && styles.pillTextOn]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CheckRow({
  label,
  hint,
  done,
  radio = false,
  onPress,
}: {
  label: string;
  hint?: string;
  done: boolean;
  radio?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked: done }}
      style={({ pressed }) => [styles.check, done && styles.checkOn, pressed && styles.pressed]}
    >
      <View style={[styles.box, radio && styles.radio, done && styles.boxOn]}>
        {done ? <Icon name={{ ios: 'checkmark', android: 'check' }} color={brand.white} size={12} /> : null}
      </View>
      <View style={styles.flex}>
        <Text style={[styles.checkLabel, done && !radio && styles.checkLabelDone]}>{label}</Text>
        {hint ? <Text style={styles.rowSub}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { fontSize: 14, lineHeight: 21, color: brand.muted },
  labeled: { gap: 2 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: brand.ink },
  list: { gap: 8 },
  bulletRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  bulletIcon: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderRadius: 14, borderWidth: 1, padding: 12 },
  noteTitle: { fontSize: 13, lineHeight: 18, fontWeight: '800', marginBottom: 2 },
  noteBody: { fontSize: 12.5, lineHeight: 18, color: brand.muted },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: { fontSize: 11.5, lineHeight: 14, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: brand.border },
  rowIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14.5, lineHeight: 19, fontWeight: '700', color: brand.ink },
  rowSub: { fontSize: 12, lineHeight: 17, color: brand.muted },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.white,
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: brand.burgundy, borderColor: brand.burgundy },
  pillText: { fontSize: 13, fontWeight: '600', color: brand.ink },
  pillTextOn: { color: brand.white, fontWeight: '800' },
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: brand.page,
    borderWidth: 1,
    borderColor: brand.border,
  },
  checkOn: { backgroundColor: tones.plum.bg, borderColor: tones.plum.border },
  box: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#D9C3CD',
    backgroundColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: { borderRadius: 11 },
  boxOn: { backgroundColor: brand.burgundy, borderColor: brand.burgundy },
  checkLabel: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: brand.ink },
  checkLabelDone: { color: brand.muted },
  pressed: { opacity: 0.85 },
});
