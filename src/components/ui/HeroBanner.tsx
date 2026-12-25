import type { ReactNode } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { Icon, type IconSpec } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { brand, cardShadow } from '@/constants/theme';

const GRADIENTS = {
  plum: ['#8A1538', '#5D1229'],
  blush: ['#FCEBE8', '#F6E1E7'],
} as const;

/**
 * The headline card at the top of an inner screen: eyebrow, title, short summary and
 * either an illustration or an icon. `children` sit underneath (badges, actions).
 */
export function HeroBanner({
  eyebrow,
  title,
  subtitle,
  icon,
  image,
  tone = 'plum',
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  icon?: IconSpec;
  image?: ImageSourcePropType;
  tone?: keyof typeof GRADIENTS;
  children?: ReactNode;
}) {
  const dark = tone === 'plum';
  return (
    <LinearGradient
      colors={GRADIENTS[tone]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, !dark && styles.cardLight]}
    >
      <View pointerEvents="none" style={[styles.orb, styles.orbLarge, dark ? styles.orbDark : styles.orbLight]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbSmall, dark ? styles.orbDark : styles.orbLight]} />

      <View style={styles.row}>
        <View style={styles.copy}>
          {eyebrow ? (
            <Text style={[styles.eyebrow, { color: dark ? '#F5C9D5' : brand.burgundy }]}>
              {eyebrow.toUpperCase()}
            </Text>
          ) : null}
          <Text style={[styles.title, { color: dark ? brand.white : brand.ink }]} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: dark ? 'rgba(255,255,255,0.84)' : brand.muted }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {image ? (
          <Image source={image} style={styles.image} accessibilityIgnoresInvertColors />
        ) : icon ? (
          <View style={[styles.iconBubble, { backgroundColor: dark ? 'rgba(255,255,255,0.16)' : brand.white }]}>
            <Icon name={icon} color={dark ? brand.white : brand.burgundy} size={28} />
          </View>
        ) : null}
      </View>
      {children ? <View style={styles.footer}>{children}</View> : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 18, gap: 14, overflow: 'hidden', ...cardShadow },
  cardLight: { borderWidth: 1, borderColor: brand.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  copy: { flex: 1, gap: 4 },
  eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.8 },
  title: { fontSize: 22, lineHeight: 27, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { fontSize: 13, lineHeight: 19 },
  image: { width: 92, height: 92, borderRadius: 46, borderWidth: 3, borderColor: 'rgba(255,255,255,0.7)' },
  iconBubble: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  orb: { position: 'absolute', borderRadius: 999 },
  orbLarge: { width: 180, height: 180, right: -60, top: -70 },
  orbSmall: { width: 90, height: 90, left: -30, bottom: -45 },
  orbDark: { backgroundColor: 'rgba(255,255,255,0.07)' },
  orbLight: { backgroundColor: 'rgba(138,21,56,0.05)' },
});
