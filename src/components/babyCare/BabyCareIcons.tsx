import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { BC } from './theme';

type Props = { size?: number; color?: string };

const STROKE = 1.6;

export function BabyFaceLineIcon({ size = 28, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="13" r="8.2" stroke={color} strokeWidth={STROKE} />
      <Path d="M12 4.8c-1.3-1.2-.7-2.9 1-2.6" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
      <Circle cx="9.2" cy="12.2" r="1" fill={color} />
      <Circle cx="14.8" cy="12.2" r="1" fill={color} />
      <Path d="M9.4 15.8c1.5 1.4 3.7 1.4 5.2 0" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
    </Svg>
  );
}

export function SyringeIcon({ size = 28, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 5.6 18.4 9l-8.6 8.6H6.4v-3.4L15 5.6z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path
        d="M6.4 17.6 3 21M16.7 7.3l3.2-3.2M18.3 2.6l3.1 3.1M11.2 9.4l1.6 1.6M9.2 11.4l1.6 1.6"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function CalendarHeartIcon({ size = 28, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.8" y="5.2" width="16.4" height="15" rx="2.4" stroke={color} strokeWidth={STROKE} />
      <Path d="M3.8 9.8h16.4M8.2 3v4M15.8 3v4" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
      <Path
        d="M12 18.2c-1.9-1.3-3.2-2.5-3.2-3.9 0-1 .8-1.7 1.7-1.7.7 0 1.2.4 1.5.9.3-.5.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.4-1.3 2.6-3.2 3.9z"
        stroke={color}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function BarsIcon({ size = 28, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="13" width="3.6" height="7" rx="1" stroke={color} strokeWidth={STROKE} />
      <Rect x="10.2" y="8.5" width="3.6" height="11.5" rx="1" stroke={color} strokeWidth={STROKE} />
      <Rect x="16.4" y="4" width="3.6" height="16" rx="1" stroke={color} strokeWidth={STROKE} />
    </Svg>
  );
}

export function AppleIcon({ size = 28, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 8c-1.4-1-3.6-1.3-5.2-.2C4.6 9.3 4.4 12.5 5.4 15.3c1 2.8 3 5.2 4.6 5.2.9 0 1.2-.5 2-.5s1.1.5 2 .5c1.6 0 3.6-2.4 4.6-5.2 1-2.8.8-6-1.4-7.5-1.6-1.1-3.8-.8-5.2.2z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path d="M12 8c0-2 .8-3.6 2.2-4.6" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
    </Svg>
  );
}

export function ShieldPlusIcon({ size = 28, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3 19 5.8v5.4c0 4.4-3 8-7 9.8-4-1.8-7-5.4-7-9.8V5.8L12 3z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path d="M12 8.6v6.2M8.9 11.7h6.2" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
    </Svg>
  );
}

export function FeetIcon({ size = 40, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Ellipse cx="13" cy="23" rx="5" ry="8.5" stroke={color} strokeWidth={2} />
      <Ellipse cx="27" cy="20" rx="5" ry="8.5" stroke={color} strokeWidth={2} />
      <Circle cx="9.6" cy="11.2" r="1.5" stroke={color} strokeWidth={1.6} />
      <Circle cx="13" cy="9.8" r="1.5" stroke={color} strokeWidth={1.6} />
      <Circle cx="16.4" cy="11" r="1.4" stroke={color} strokeWidth={1.6} />
      <Circle cx="23.6" cy="8" r="1.4" stroke={color} strokeWidth={1.6} />
      <Circle cx="27" cy="6.8" r="1.5" stroke={color} strokeWidth={1.6} />
      <Circle cx="30.4" cy="8.2" r="1.5" stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

export function ChecklistCalendarIcon({ size = 34, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.8" y="5" width="16.4" height="15.5" rx="2.4" stroke={color} strokeWidth={1.5} />
      <Path d="M8.2 3v4M15.8 3v4" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Path
        d="m7.2 11.4 1 1 1.6-1.8M7.2 15.6l1 1 1.6-1.8M12 11.8h4.8M12 16h4.8"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ScaleIcon({ size = 20, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.5" y="3.5" width="17" height="17" rx="4" stroke={color} strokeWidth={STROKE} />
      <Path d="M8 11a4 4 0 0 1 8 0" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
      <Path d="m12 11 1.6-2" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
    </Svg>
  );
}

export function RulerIcon({ size = 20, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="m3 16.5 13.5-13.5 4.5 4.5L7.5 21 3 16.5z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <Path
        d="m7 12.5 1.8 1.8M9.8 9.7l1.2 1.2M12.6 6.9l1.8 1.8"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function HeadIcon({ size = 20, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5c4.4 0 7.5 3.1 7.5 7.2 0 2.6-1.3 4.6-3.3 5.8v3.5H9.6v-2.3c-.9.1-2-.2-2.6-.9-.6-.7-.6-1.6-.6-2.4l-1.6-.3c-.5-.1-.7-.6-.4-1L6 10.4C6.3 6.4 8.8 3.5 12 3.5Z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function MaleIcon({ size = 20, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="10" cy="14" r="5.5" stroke={color} strokeWidth={1.9} />
      <Path d="m14 10 6-6M14.5 4H20v5.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function FemaleIcon({ size = 20, color = BC.plum }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="9" r="5.5" stroke={color} strokeWidth={1.9} />
      <Path d="M12 14.5V21M9 18h6" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}
