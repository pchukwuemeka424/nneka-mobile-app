/**
 * Small shared building blocks for Cycle Intelligence screens.
 */

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';

import { Icon, InfoNote, PageHeader, Text, type IconSpec } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { brand, cardShadow, spacing, tones, type ToneName } from '@/constants/theme';

export function CycleHeader({
  title,
  subtitle,
  eyebrow = 'Cycle',
  right,
  showBack = true,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  right?: ReactNode;
  showBack?: boolean;
}) {
  return (
    <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} right={right} showBack={showBack} />
  );
}

export function SectionTitle({
  children,
  action,
  icon,
  tone = 'plum',
}: {
  children: string;
  action?: ReactNode;
  icon?: IconSpec;
  tone?: ToneName;
}) {
  return (
    <View style={styles.sectionRow}>
      <View style={styles.sectionLead}>
        {icon ? (
          <View style={[styles.sectionIcon, { backgroundColor: tones[tone].bg }]}>
            <Icon name={icon} color={tones[tone].fg} size={14} />
          </View>
        ) : null}
        <Text style={[styles.sectionTitle, styles.flex]} accessibilityRole="header">
          {children}
        </Text>
      </View>
      {action}
    </View>
  );
}

export function Panel({
  children,
  style,
  tone = 'white',
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'white' | 'blush' | 'plum';
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const toneStyle =
    tone === 'blush' ? styles.panelBlush : tone === 'plum' ? styles.panelPlum : styles.panelWhite;
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.panel, toneStyle, pressed && styles.pressed, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.panel, toneStyle, style]}>{children}</View>;
}

export function EstimateTag({ recorded = false }: { recorded?: boolean }) {
  return (
    <View
      style={[styles.tag, recorded ? styles.tagRecorded : styles.tagEstimated]}
      accessibilityLabel={recorded ? 'Recorded' : 'Estimated'}
    >
      <Text style={[styles.tagText, { color: recorded ? C.white : C.plum }]}>
        {recorded ? 'Recorded' : 'Estimated'}
      </Text>
    </View>
  );
}

export function InsightCard({
  title,
  body,
  icon,
  androidIcon,
  onPress,
  footer,
}: {
  title: string;
  body: string;
  icon?: SFSymbol;
  androidIcon?: string;
  onPress?: () => void;
  footer?: ReactNode;
}) {
  return (
    <Panel onPress={onPress} accessibilityLabel={title}>
      <View style={styles.insightRow}>
        {icon ? (
          <View style={styles.iconBubble}>
            <SymbolView
              name={{ ios: icon, android: (androidIcon ?? 'info') as never, web: (androidIcon ?? 'info') as never }}
              tintColor={brand.burgundy}
              size={18}
            />
          </View>
        ) : null}
        <View style={styles.flex}>
          <Text style={styles.insightTitle}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>
        {onPress ? (
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            tintColor={C.faint}
            size={16}
          />
        ) : null}
      </View>
      {footer}
    </Panel>
  );
}

export function NavTile({
  title,
  subtitle,
  href,
  icon,
  androidIcon,
}: {
  title: string;
  subtitle: string;
  href: string;
  icon: SFSymbol;
  androidIcon: string;
}) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(href as never)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={styles.tileIcon}>
        <SymbolView
          name={{ ios: icon, android: androidIcon as never, web: androidIcon as never }}
          tintColor={brand.burgundy}
          size={18}
        />
      </View>
      <Text style={styles.tileTitle}>{title}</Text>
      <Text style={styles.tileSub} numberOfLines={2}>
        {subtitle}
      </Text>
    </Pressable>
  );
}

export function QuickAction({
  label,
  icon,
  androidIcon,
  onPress,
}: {
  label: string;
  icon: SFSymbol;
  androidIcon: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}
    >
      <View style={styles.quickCircle}>
        <SymbolView
          name={{ ios: icon, android: androidIcon as never, web: androidIcon as never }}
          tintColor={brand.burgundy}
          size={22}
        />
      </View>
      <Text style={styles.quickLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

export function HubButton({
  title,
  subtitle,
  href,
  icon,
  androidIcon,
}: {
  title: string;
  subtitle: string;
  href: string;
  icon: SFSymbol;
  androidIcon: string;
}) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(href as never)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      style={({ pressed }) => [styles.hubButton, pressed && styles.pressed]}
    >
      <View style={styles.hubIcon}>
        <SymbolView
          name={{ ios: icon, android: androidIcon as never, web: androidIcon as never }}
          tintColor={C.white}
          size={22}
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.hubTitle}>{title}</Text>
        <Text style={styles.tileSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        tintColor={C.faint}
        size={16}
      />
    </Pressable>
  );
}

/** One row inside a `Panel` list. Set `last` on the final row to drop its divider. */
export function NavRow({
  title,
  subtitle,
  href,
  icon,
  androidIcon,
  last = false,
}: {
  title: string;
  subtitle: string;
  href: string;
  icon: SFSymbol;
  androidIcon: string;
  last?: boolean;
}) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(href as never)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      style={({ pressed }) => [styles.navRow, !last && styles.navRowDivider, pressed && styles.pressed]}
    >
      <View style={styles.iconBubble}>
        <SymbolView
          name={{ ios: icon, android: androidIcon as never, web: androidIcon as never }}
          tintColor={brand.burgundy}
          size={18}
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.tileTitle}>{title}</Text>
        <Text style={styles.tileSub}>{subtitle}</Text>
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        tintColor={C.faint}
        size={16}
      />
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  accessibilityHint,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityHint?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityHint={accessibilityHint}
      hitSlop={4}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Disclaimer({ children }: { children?: string }) {
  return (
    <InfoNote style={styles.disclaimer}>
      {children ??
        'Estimates only — not a diagnosis and not contraception. Pregnancy is possible on any day of the cycle.'}
    </InfoNote>
  );
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<import('react-native').TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}>
          <View style={styles.bulletDot} />
          <Text style={[styles.body, styles.flex]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

export function ErrorText({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {message}
    </Text>
  );
}

export function SuccessText({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return <Text style={styles.success}>{message}</Text>;
}

export const cycleStyles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl, gap: spacing.base, backgroundColor: brand.page },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: brand.ink, marginTop: 2 },
  muted: { fontSize: 13, color: brand.muted, lineHeight: 18 },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  sectionTitle: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: brand.ink },
  sectionLead: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  panel: { borderRadius: 20, padding: spacing.base, gap: spacing.sm, borderWidth: 1 },
  panelWhite: { backgroundColor: brand.white, borderColor: brand.border, ...cardShadow },
  panelBlush: { backgroundColor: '#FDF0EE', borderColor: C.blushDeep },
  panelPlum: { backgroundColor: tones.plum.bg, borderColor: tones.plum.border },
  pressed: { opacity: 0.85 },
  tag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  tagEstimated: { borderWidth: 1, borderColor: C.plum, borderStyle: 'dashed' },
  tagRecorded: { backgroundColor: C.period },
  tagText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  insightRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  iconBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: tones.plum.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightTitle: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: brand.ink, marginBottom: 2 },
  body: { fontSize: 14, lineHeight: 21, color: brand.muted },
  tile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: brand.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brand.border,
    padding: spacing.md,
    gap: 6,
    minHeight: 112,
    ...cardShadow,
  },
  tileIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: tones.plum.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  tileTitle: { fontSize: 14.5, lineHeight: 19, fontWeight: '800', color: brand.ink },
  tileSub: { fontSize: 12, lineHeight: 16, color: brand.muted },
  quickAction: { flex: 1, alignItems: 'center', gap: 6 },
  quickCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: tones.plum.bg,
    borderWidth: 1,
    borderColor: tones.plum.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 12, fontWeight: '700', color: brand.ink, textAlign: 'center' },
  hubButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    padding: spacing.base,
    ...cardShadow,
  },
  hubIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: brand.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTitle: { fontSize: 16, fontWeight: '800', color: brand.ink, marginBottom: 2 },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 11 },
  navRowDivider: { borderBottomWidth: 1, borderBottomColor: brand.border },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.white,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 38,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: brand.burgundy, borderColor: brand.burgundy },
  chipText: { fontSize: 13, color: brand.ink, fontWeight: '600' },
  chipTextOn: { color: C.white, fontWeight: '800' },
  disclaimer: { marginTop: spacing.sm },
  bulletRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.period, marginTop: 8 },
  error: { color: C.danger, fontSize: 13 },
  success: { color: C.success, fontSize: 13 },
});
