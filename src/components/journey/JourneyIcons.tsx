import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { BC } from '@/components/babyCare/theme';

type Props = { size?: number; color?: string };

const STROKE = 1.6;

export function HeartPulseIcon({ size = 24, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 20.2c-4.6-3.1-8.4-6.3-8.4-10.2 0-2.6 2-4.6 4.5-4.6 1.6 0 3 .8 3.9 2.1.9-1.3 2.3-2.1 3.9-2.1 2.5 0 4.5 2 4.5 4.6 0 3.9-3.8 7.1-8.4 10.2z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path
        d="M5 12h3.2l1.4-2.4 2.2 4.6 1.6-3.2 1 1h4.6"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SproutIcon({ size = 24, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 21v-9" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
      <Path
        d="M12 12c0-3.6 2.6-6.4 7.2-6.6.1 4.4-2.7 6.6-7.2 6.6z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path
        d="M12 14.2c0-3-2.2-5.4-6.2-5.6-.1 3.8 2.3 5.6 6.2 5.6z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function StopwatchIcon({ size = 24, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="13.5" r="7.5" stroke={color} strokeWidth={STROKE} />
      <Path
        d="M10 2.8h4M12 2.8V6M12 13.5V9.6M18.2 6.6l1.4-1.4"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function WeighScaleIcon({ size = 24, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.2" y="3.2" width="17.6" height="17.6" rx="3.6" stroke={color} strokeWidth={STROKE} />
      <Rect x="7" y="6.4" width="10" height="4.6" rx="1.6" stroke={color} strokeWidth={1.4} />
      <Path d="M12 8.8 13.2 7.6" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}
