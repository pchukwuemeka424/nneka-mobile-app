/**
 * Cycle Intelligence tokens — white + soft blush foundation, plum/burgundy accents.
 * Recorded events are solid; estimates are outlined so they never look confirmed.
 */
export const cycle = {
  // Calendar
  period: '#F05A7E', // recorded period (solid coral-pink)
  periodEstimated: '#F05A7E', // estimated period (dotted coral-pink)
  periodSoft: '#FDE8EE',
  fertile: '#1D9A9A', // fertile window (teal numbers)
  fertileSoft: '#E6F5F5',
  ovulation: '#EA580C', // ovulation (dotted orange circle)
  ovulationSoft: '#FFF1E8',
  dayIdle: '#F7F1F3',
  selectedRing: '#5E174E',

  // Surfaces + text
  surface: '#FFFFFF',
  pageBg: '#FFF9F8',
  blush: '#FCEBE8',
  blushDeep: '#F6D8D3',
  ink: '#2B1A2A',
  muted: '#7D6B78',
  faint: '#B9AAB4',
  purple: '#5E174E',
  plum: '#5E174E',
  plumSoft: '#F8EAF2',
  burgundy: '#7A1F3D',
  border: '#EFE4EA',
  white: '#FFFFFF',

  // Status
  success: '#2F6F4E',
  successSoft: '#E8F3EC',
  warning: '#9A6212',
  warningSoft: '#FBF3E0',
  danger: '#C2321F',
  dangerSoft: '#FBE9E6',
} as const;
