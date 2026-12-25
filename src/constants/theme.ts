/**
 * Nneka design tokens — premium maternal healthcare
 * Deep plum + soft blush, matching the home brand system.
 */

export const colors = {
  // Brand — matched to home design reference
  purple: '#5E174E',
  purpleDeep: '#501B47',
  purpleSoft: '#F8EAF2',
  purpleBorder: '#EAD6E4',
  orange: '#D9652B',
  orangeSoft: '#FFF1E4',
  blush: '#FCEBE8',
  pink: '#D17B8A',

  // Legacy aliases kept for existing screens
  navy: '#5E174E',
  navySoft: '#501B47',
  blue: '#5E174E',
  blueSoft: '#F8EAF2',
  rose: '#D17B8A',
  roseSoft: '#FCEBE8',
  cream: '#FFF8F4',
  white: '#FFFFFF',
  mist: '#F8EAF2',
  border: '#F0E8EC',
  text: '#2B1A2A',
  textMuted: '#8A7A86',
  textInverse: '#FFFFFF',
  success: '#2F6F4E',
  successSoft: '#E8F3EC',
  warning: '#B7791F',
  warningSoft: '#FBF3E0',
  danger: '#DF3E2A',
  dangerSoft: '#F9E8E6',
  overlay: 'rgba(80,27,71,0.45)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const typography = {
  display: { fontSize: 32, fontWeight: '700' as const, lineHeight: 38 },
  title: { fontSize: 24, fontWeight: '700' as const, lineHeight: 30 },
  heading: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  label: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  overline: {
    fontSize: 12,
    fontWeight: '700' as const,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
  },
} as const;

/** Surfaces and text used by the designed screens (home, cycle today, check-in). */
export const brand = {
  page: '#FDF9F7',
  white: '#FFFFFF',
  burgundy: '#8A1538',
  burgundyDeep: '#5D1229',
  plum: '#5E174E',
  ink: '#2A1820',
  muted: '#6E5A63',
  faint: '#B9AAB4',
  border: '#F1E6E8',
  sand: '#FAF0EE',
  rose: '#F8E6EC',
} as const;

/** Launch splash. `base` must match the native splash `backgroundColor` in app.json. */
export const splash = {
  base: '#5A134B',
  top: '#6A1D5A',
  bottom: '#400D36',
  glow: 'rgba(255,255,255,0.05)',
  ink: '#FFFFFF',
  accent: '#E8C9A8',
  muted: 'rgba(255,255,255,0.7)',
} as const;

/** Icon bubble / accent pairs. `bg` is the soft fill, `fg` the icon and accent colour. */
export const tones = {
  plum: { bg: '#F6E8EC', fg: '#8A1538', border: '#EED6DF' },
  rose: { bg: '#FDE8EE', fg: '#C2325A', border: '#F7D3DD' },
  teal: { bg: '#E3F3F3', fg: '#1D7A7A', border: '#CDE8E8' },
  amber: { bg: '#FCEFD6', fg: '#A8650F', border: '#F4DFB4' },
  green: { bg: '#E3F1E5', fg: '#246B35', border: '#CBE4D0' },
  danger: { bg: '#FBE9E6', fg: '#C2321F', border: '#F3CFC9' },
  neutral: { bg: '#F4EEF0', fg: '#6E5A63', border: '#EAE0E4' },
} as const;

export type ToneName = keyof typeof tones;

export const cardShadow = {
  shadowColor: '#5D1229',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.06,
  shadowRadius: 12,
  elevation: 2,
} as const;

export const shadows = {
  sm: {
    shadowColor: '#4A2170',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#4A2170',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  },
} as const;
