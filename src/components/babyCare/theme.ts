import { Dimensions, Platform } from 'react-native';

/** Baby Care layout is specified on the 470px-wide design canvas and scaled to the device. */
const SCREEN_W = Dimensions.get('window').width;
export const s = (n: number) => Math.round(n * (SCREEN_W / 470) * 10) / 10;
export const SCREEN_WIDTH = SCREEN_W;
export const H_PAD = s(18);

export const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });

/** Palette sampled from the Baby Care design reference. */
export const BC = {
  bg: '#FDF6F0',
  sheet: '#FFFBF9',
  plum: '#5C1446',
  plumDeep: '#4A0F38',
  ink: '#2B1A2A',
  muted: '#7E6E7A',
  card: '#FFFFFF',
  border: '#F1E4E1',
  inputBorder: '#EADDDA',
  tile: '#FBECEA',
  tileActive: '#F9E2CB',
  iconBox: '#FCE3E1',
  chip: '#F6ECEA',
  gold: '#D9A05B',
  peach: '#FBE3D3',
  danger: '#C43B2E',
  dangerSoft: '#FDECEA',
  success: '#2E7D4F',
  successSoft: '#E7F3EC',
  warn: '#B7791F',
  warnSoft: '#FBF1DE',
  gradient: ['#6A1044', '#540936', '#410529'] as const,
  goldBright: '#F0B44C',
  tipBg: '#FDF0E3',
} as const;

export const cardShadow = {
  shadowColor: '#9A5263',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.08,
  shadowRadius: 10,
  elevation: 2,
} as const;
