import { home } from '@/constants/homeDesign';

export const J = {
  bg: '#FDF5F5',
  maroon: '#621040',
  maroonDeep: '#410529',
  gradient: ['#6A1044', '#540936', '#410529'] as const,
  gold: '#E8B04B',
  goldGradient: ['#F5C065', '#E59B42'] as const,
  peach: '#FBE0CC',
  card: home.white,
  border: '#F2E5EB',
  ink: home.ink,
  body: '#4E3E48',
  muted: home.muted,
  soft: home.purpleSoft,
  sos: home.sos,
  sosSoft: '#FFF5F4',
  sosBorder: '#F0C9C4',
  okBg: '#DCF1D6',
  okFg: '#246B33',
  warnBg: '#FCECD2',
  warnFg: '#A66B16',
  white: home.white,
} as const;

export const cardShadow = {
  shadowColor: J.maroon,
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
} as const;
