import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  View,
  type ImageSourcePropType,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';

import {
  AppleIcon,
  BabyFaceLineIcon,
  BarsIcon,
  CalendarHeartIcon,
  ShieldPlusIcon,
  SyringeIcon,
} from './BabyCareIcons';
import { BC, H_PAD, cardShadow, s } from './theme';

type IconAction = {
  ios: SFSymbol;
  android: AndroidSymbol;
  label: string;
  onPress: () => void;
};

export function BabyCareHeader({
  title,
  actions = [],
  onBack,
  showBackLabel = true,
  titleIcon,
}: {
  title: string;
  actions?: IconAction[];
  onBack?: () => void;
  showBackLabel?: boolean;
  titleIcon?: ReactNode;
}) {
  const router = useRouter();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <View style={styles.header}>
      <Pressable
        onPress={back}
        hitSlop={10}
        style={styles.backBtn}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <SymbolView
          name={{ ios: 'chevron.left', android: 'arrow_back_ios', web: 'arrow_back_ios' }}
          tintColor={BC.plum}
          size={s(20)}
          weight="semibold"
        />
        {showBackLabel ? <Text style={styles.backText}>Back</Text> : null}
      </Pressable>
      <View style={styles.headerTitleWrap} pointerEvents="none">
        {titleIcon}
        <Text style={styles.headerTitleText} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={styles.headerActions}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            style={({ pressed }) => [styles.circleBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={a.label}
          >
            <SymbolView
              name={{ ios: a.ios, android: a.android, web: a.android }}
              tintColor={BC.plum}
              size={s(19)}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Standard Baby Care sub-screen: cream page, "Baby Care" header and padded scroll content. */
export function BabyCareScreen({
  title = 'Baby Care',
  children,
  actions,
  titleIcon,
}: {
  title?: string;
  children: ReactNode;
  actions?: IconAction[];
  titleIcon?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <BabyCareHeader title={title} actions={actions} showBackLabel={false} titleIcon={titleIcon} />
      <ScrollView
        contentContainerStyle={styles.screenContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function SubScreenHero({
  title,
  subtitle,
  image,
  bottom,
}: {
  title: string;
  subtitle: string;
  image: ImageSourcePropType;
  bottom?: ReactNode;
}) {
  return (
    <View style={styles.subHero}>
      <View style={styles.subHeroCopy}>
        <Text style={styles.subHeroTitle}>{title}</Text>
        <Text style={styles.subHeroSub}>{subtitle}</Text>
        {bottom ? <View style={styles.subHeroBottom}>{bottom}</View> : null}
      </View>
      <View style={styles.subHeroBlob}>
        <Image source={image} style={styles.subHeroImg} resizeMode="cover" />
      </View>
    </View>
  );
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  light,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  light?: boolean;
}) {
  return (
    <View style={[styles.segTrack, light && styles.segTrackLight]}>
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [styles.segTab, on && styles.segTabOn, pressed && styles.pressed]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.segText, on && styles.segTextOn]} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TipCard({
  icon,
  title,
  body,
  right,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const inner = (
    <View style={styles.tipCard}>
      <View style={styles.tipIcon}>{icon}</View>
      <View style={styles.flex}>
        <Text style={styles.tipTitle}>{title}</Text>
        <Text style={styles.tipBody}>{body}</Text>
      </View>
      {right}
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.pressed]} accessibilityRole="button">
      {inner}
    </Pressable>
  );
}

export function BCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function IconBox({ children, size = s(64), bg = BC.iconBox }: { children: ReactNode; size?: number; bg?: string }) {
  return (
    <View style={[styles.iconBox, { width: size, height: size, borderRadius: size * 0.26, backgroundColor: bg }]}>
      {children}
    </View>
  );
}

export function CardHeading({
  icon,
  title,
  subtitle,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.cardHeading}>
      <IconBox>{icon}</IconBox>
      <View style={styles.flex}>
        <Text style={styles.cardTitle}>{title}</Text>
        {subtitle ? <Text style={styles.cardSub}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button">
          <Text style={styles.sectionAction}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  icon = 'plus',
  variant = 'solid',
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  icon?: 'plus' | 'none';
  variant?: 'solid' | 'outline';
}) {
  const solid = variant === 'solid';
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => [
        styles.primaryBtn,
        !solid && styles.primaryBtnOutline,
        (pressed || loading) && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {loading ? (
        <ActivityIndicator color={solid ? BC.card : BC.plum} />
      ) : (
        <>
          {icon === 'plus' ? (
            <View style={[styles.plusCircle, !solid && { backgroundColor: BC.plum }]}>
              <SymbolView
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                tintColor={solid ? BC.plum : BC.card}
                size={s(14)}
                weight="bold"
              />
            </View>
          ) : null}
          <Text style={[styles.primaryText, !solid && { color: BC.plum }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  wrap = false,
}: {
  options: { value: T; label: string; icon?: (color: string) => ReactNode }[];
  value: T | T[] | null;
  onChange: (next: T) => void;
  wrap?: boolean;
}) {
  const isOn = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={[styles.chipRow, wrap && styles.chipWrap]}>
      {options.map((opt) => {
        const on = isOn(opt.value);
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [styles.chip, !wrap && styles.flex, on && styles.chipOn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            {opt.icon ? opt.icon(on ? BC.card : BC.plum) : null}
            <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function FieldLabel({ children }: { children: string }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

export function MeasureInput({
  icon,
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
  keyboardType = 'decimal-pad',
  multiline,
}: {
  icon?: ReactNode;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  accessibilityLabel: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
}) {
  return (
    <View style={[styles.input, multiline && styles.inputMulti]}>
      {icon}
      <RNTextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A898A4"
        keyboardType={keyboardType}
        multiline={multiline}
        style={[styles.inputText, multiline && styles.inputTextMulti]}
        accessibilityLabel={accessibilityLabel}
      />
    </View>
  );
}

export function EduNote({ children }: { children?: string }) {
  return (
    <Text style={styles.eduNote}>
      {children ?? 'Always follow your clinic’s advice.'}
    </Text>
  );
}

export function Banner({
  tone,
  title,
  message,
}: {
  tone: 'danger' | 'warn' | 'success' | 'info';
  title?: string;
  message: string;
}) {
  const palette = {
    danger: [BC.dangerSoft, BC.danger],
    warn: [BC.warnSoft, BC.warn],
    success: [BC.successSoft, BC.success],
    info: [BC.tile, BC.plum],
  }[tone];
  return (
    <View style={[styles.banner, { backgroundColor: palette[0] }]}>
      {title ? <Text style={[styles.bannerTitle, { color: palette[1] }]}>{title}</Text> : null}
      <Text style={[styles.bannerText, { color: palette[1] }]}>{message}</Text>
    </View>
  );
}

export function NeedsBabyCard({ feature }: { feature: string }) {
  const router = useRouter();
  return (
    <BCard>
      <Text style={styles.cardTitle}>Add your baby first</Text>
      <Text style={styles.cardSub}>
        Record your baby’s birth details in Baby Care to start using {feature}.
      </Text>
      <PrimaryButton title="Add Baby Details" onPress={() => router.replace('/baby-care')} />
    </BCard>
  );
}

export type FeatureKey = 'growth' | 'vaccines' | 'visits' | 'milestones' | 'feeding' | 'illness';

export const FEATURES: { key: FeatureKey; label: string; href: Href; Icon: typeof SyringeIcon }[] = [
  { key: 'growth', label: 'Growth\nTracker', href: '/baby-care/growth', Icon: BabyFaceLineIcon },
  { key: 'vaccines', label: 'Vaccines', href: '/baby-care/immunizations', Icon: SyringeIcon },
  { key: 'visits', label: 'Clinic\nVisits', href: '/baby-care/visits', Icon: CalendarHeartIcon },
  { key: 'milestones', label: 'Development\nMilestones', href: '/baby-care/milestones', Icon: BarsIcon },
  { key: 'feeding', label: 'Feeding &\nNutrition', href: '/baby-care/feeding', Icon: AppleIcon },
  { key: 'illness', label: 'Illness &\nCare', href: '/baby-care/illness', Icon: ShieldPlusIcon },
];

export function FeatureTiles({ active }: { active?: FeatureKey }) {
  const router = useRouter();
  return (
    <View style={styles.tiles}>
      {FEATURES.map(({ key, label, href, Icon }) => {
        const on = key === active;
        return (
          <Pressable
            key={key}
            onPress={() => router.push(href)}
            style={({ pressed }) => [styles.tile, on && styles.tileOn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={label.replace('\n', ' ')}
          >
            <View style={[styles.tileIcon, on && styles.tileIconOn]}>
              <Icon size={s(30)} />
            </View>
            <Text
              style={styles.tileLabel}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export type MenuItem = { label: string; ios: SFSymbol; android: AndroidSymbol; onPress: () => void; danger?: boolean };

export function MoreMenu({
  visible,
  onClose,
  items,
}: {
  visible: boolean;
  onClose: () => void;
  items: MenuItem[];
}) {
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.menu}>
          {items.map((item, i) => (
            <Pressable
              key={item.label}
              onPress={() => {
                onClose();
                item.onPress();
              }}
              style={({ pressed }) => [styles.menuItem, i > 0 && styles.menuDivider, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <SymbolView
                name={{ ios: item.ios, android: item.android, web: item.android }}
                tintColor={item.danger ? BC.danger : BC.plum}
                size={s(18)}
              />
              <Text style={[styles.menuText, item.danger && { color: BC.danger }]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BC.bg },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  screenContent: { paddingHorizontal: H_PAD, paddingTop: s(6), paddingBottom: s(40), gap: s(14) },

  header: {
    height: s(52),
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: H_PAD,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: s(6), minWidth: s(90), zIndex: 1 },
  backText: { color: BC.plum, fontSize: s(18), fontWeight: '600' },
  headerTitleWrap: {
    position: 'absolute',
    left: s(100),
    right: s(100),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(8),
  },
  headerTitleText: { color: BC.plum, fontSize: s(21), fontWeight: '700' },
  headerActions: { marginLeft: 'auto', flexDirection: 'row', gap: s(12) },
  circleBtn: {
    width: s(40),
    height: s(40),
    borderRadius: s(20),
    backgroundColor: BC.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },

  card: {
    backgroundColor: BC.card,
    borderRadius: s(18),
    borderWidth: 1,
    borderColor: BC.border,
    padding: s(16),
    gap: s(12),
    ...cardShadow,
  },
  iconBox: { alignItems: 'center', justifyContent: 'center' },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: s(16) },
  cardTitle: { color: BC.plum, fontSize: s(21), lineHeight: s(26), fontWeight: '800' },
  cardSub: { color: BC.ink, fontSize: s(14.5), lineHeight: s(20), marginTop: s(2) },

  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: s(6) },
  sectionTitle: { color: BC.plum, fontSize: s(19), fontWeight: '800' },
  sectionAction: { color: BC.gold, fontSize: s(14), fontWeight: '700' },

  primaryBtn: {
    height: s(54),
    borderRadius: s(18),
    backgroundColor: BC.plum,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(12),
    shadowColor: BC.plum,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnOutline: {
    backgroundColor: BC.card,
    borderWidth: 1.5,
    borderColor: BC.plum,
    shadowOpacity: 0,
    elevation: 0,
  },
  plusCircle: {
    width: s(24),
    height: s(24),
    borderRadius: s(12),
    backgroundColor: BC.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: BC.card, fontSize: s(18), fontWeight: '700' },

  chipRow: { flexDirection: 'row', gap: s(10) },
  chipWrap: { flexWrap: 'wrap', gap: s(8) },
  chip: {
    minHeight: s(42),
    paddingHorizontal: s(14),
    borderRadius: s(12),
    backgroundColor: BC.chip,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(8),
  },
  chipOn: { backgroundColor: BC.plum },
  chipText: { color: BC.ink, fontSize: s(14.5), fontWeight: '600' },
  chipTextOn: { color: BC.card },

  fieldLabel: { color: BC.ink, fontSize: s(15), fontWeight: '700' },
  input: {
    minHeight: s(48),
    borderRadius: s(12),
    borderWidth: 1,
    borderColor: BC.inputBorder,
    backgroundColor: BC.card,
    paddingHorizontal: s(12),
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(10),
  },
  inputMulti: { alignItems: 'flex-start', paddingVertical: s(10) },
  inputText: { flex: 1, color: BC.ink, fontSize: s(15.5), paddingVertical: 0 },
  inputTextMulti: { minHeight: s(60), textAlignVertical: 'top' },

  eduNote: { color: BC.muted, fontSize: s(12.5), lineHeight: s(17), fontStyle: 'italic' },
  banner: { borderRadius: s(14), padding: s(14), gap: s(4) },
  bannerTitle: { fontSize: s(16), fontWeight: '800' },
  bannerText: { fontSize: s(14), lineHeight: s(19) },

  tiles: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -s(8) },
  tile: {
    width: s(74),
    alignItems: 'center',
    paddingTop: s(6),
    paddingBottom: s(8),
    borderRadius: s(16),
    gap: s(6),
  },
  tileOn: { backgroundColor: BC.tileActive },
  tileIcon: {
    width: s(60),
    height: s(48),
    borderRadius: s(14),
    backgroundColor: BC.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconOn: { backgroundColor: 'transparent' },
  tileLabel: {
    color: BC.ink,
    fontSize: s(10.5),
    lineHeight: s(13.5),
    fontWeight: '600',
    textAlign: 'center',
  },

  backdrop: { flex: 1, backgroundColor: 'rgba(43,16,42,0.25)', alignItems: 'flex-end' },
  menu: {
    marginTop: s(100),
    marginRight: H_PAD,
    width: s(250),
    backgroundColor: BC.card,
    borderRadius: s(16),
    paddingVertical: s(4),
    ...cardShadow,
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: s(12), paddingHorizontal: s(16), height: s(50) },
  menuDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: BC.border },
  menuText: { color: BC.ink, fontSize: s(15.5), fontWeight: '600' },

  subHero: { flexDirection: 'row', alignItems: 'center', gap: s(10), marginBottom: s(2) },
  subHeroCopy: { flex: 1, gap: s(6) },
  subHeroTitle: { color: BC.plumDeep, fontSize: s(28), lineHeight: s(33), fontWeight: '800' },
  subHeroSub: { color: BC.ink, fontSize: s(14.5), lineHeight: s(20) },
  subHeroBottom: { marginTop: s(4) },
  subHeroBlob: {
    width: s(156),
    height: s(156),
    borderRadius: s(78),
    marginRight: -s(10),
    backgroundColor: BC.peach,
    overflow: 'hidden',
  },
  subHeroImg: { width: '100%', height: '100%' },

  segTrack: {
    flexDirection: 'row',
    backgroundColor: '#F3E7E4',
    borderRadius: s(22),
    padding: s(4),
    gap: s(4),
  },
  segTrackLight: { backgroundColor: BC.card, borderWidth: 1, borderColor: '#EED9DC', ...cardShadow },
  segTab: {
    flex: 1,
    height: s(38),
    borderRadius: s(19),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: s(8),
  },
  segTabOn: { backgroundColor: BC.plum },
  segText: { color: BC.ink, fontSize: s(14), fontWeight: '700' },
  segTextOn: { color: BC.card },

  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(14),
    backgroundColor: '#FBF0E4',
    borderRadius: s(18),
    padding: s(16),
  },
  tipIcon: { width: s(40), height: s(40), alignItems: 'center', justifyContent: 'center' },
  tipTitle: { color: BC.plumDeep, fontSize: s(16), fontWeight: '800' },
  tipBody: { color: BC.ink, fontSize: s(13.5), lineHeight: s(19), marginTop: s(2) },
});
