import Svg, { Circle, Path } from 'react-native-svg';

type IconProps = {
  size?: number;
  color?: string;
  /** Color that shows through cutouts, usually the pink icon circle. */
  cutout?: string;
};

export function HeartPulseIcon({
  size = 18,
  color = '#5C1848',
  cutout = '#FDE8EA',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M12 20.4c-4.1-3.1-7.6-6.2-7.6-10.1C4.4 7.2 6.6 5.2 9.1 5.2c1.5 0 2.6.7 3 1.9.4-1.2 1.5-1.9 3-1.9 2.5 0 4.7 2 4.7 5.1 0 3.9-3.5 7-7.8 10.1z"
      />
      <Path
        d="M6.1 12.1h2.4l1.35-2.5 2.15 4.3 1.45-2.2H18"
        stroke={cutout}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export function HospitalIcon({
  size = 20,
  color = '#5C1848',
  cutout = '#FDE8EA',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M4.5 9.2 12 4.2l7.5 5v10.2H4.5V9.2z"
      />
      <Path fill={cutout} d="M11 8.6h2V11h2.4v2H13v2.4h-2V13H8.6v-2H11V8.6z" />
      <Path fill={cutout} d="M10.2 16.2h3.6V19.4h-3.6z" />
    </Svg>
  );
}

export function HospitalOutlineIcon({
  size = 22,
  color = '#8E7A88',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5.2 20.2V6.4c0-.8.7-1.5 1.5-1.5h10.6c.8 0 1.5.7 1.5 1.5v13.8"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path
        d="M3.8 20.2h16.4"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <Path
        d="M12 8.1v5.6M9.2 10.9h5.6"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function OpenBookIcon({
  size = 20,
  color = '#5C1848',
  cutout = '#FDE8EA',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M3.2 5.2c2.4-.7 4.6-.2 7.2 1.2v13.2c-2.4-1.1-4.5-1.4-7.2-.7V5.2z"
      />
      <Path
        fill={color}
        d="M20.8 5.2c-2.4-.7-4.6-.2-7.2 1.2v13.2c2.4-1.1 4.5-1.4 7.2-.7V5.2z"
      />
      <Path d="M12 6.6v12.4" stroke={cutout} strokeWidth={1.3} />
      <Path
        d="M6.2 8.2h3.2M6.4 10.6h2.8M14.6 8.2h3.2M14.8 10.6h2.8"
        stroke={cutout}
        strokeWidth={0.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ParentChildIcon({
  size = 20,
  color = '#5C1848',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="8" cy="5.2" r="2.7" fill={color} />
      <Path
        fill={color}
        d="M3.4 19.8c.2-4.6 2.5-7 5.6-7 2.2 0 3.6 1.1 4.4 2.6-.9.7-1.5 1.7-1.6 2.9-.1.8.1 1.5.4 1.5H3.4z"
      />
      <Circle cx="16.3" cy="8.7" r="2.05" fill={color} />
      <Path
        fill={color}
        d="M13.2 19.8c.15-2.7 1.35-4.4 3.3-4.4 1.9 0 3.1 1.6 3.3 4.4h-6.6z"
      />
    </Svg>
  );
}

type LineIconProps = { size?: number; color?: string };

/** Outline pregnant silhouette — Pregnancy Tracker tile. */
export function PregnancyLineIcon({ size = 32, color = '#FFFFFF' }: LineIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Circle cx="14" cy="6" r="3.2" stroke={color} strokeWidth={1.8} />
      <Path
        d="M12.2 11.2c-1.6 1.6-2.4 4-2 6.6.3 2.2 1.6 3.6 3.4 4.2M15.6 11c1.4.9 2 2.4 1.8 3.8 3.4.2 6 2.6 6 5.9 0 3.6-3.1 6.3-7.2 6.3h-2.4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M13.6 22v6.2M17.6 18.8c1.6.4 2.6 1.6 2.6 3"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Calendar with a drop — Period & Cycle tile. */
export function CycleCalendarIcon({ size = 32, color = '#FFFFFF' }: LineIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path
        d="M7.5 7.5h17a2.5 2.5 0 0 1 2.5 2.5v14.5a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 5 24.5V10a2.5 2.5 0 0 1 2.5-2.5zM5 13h22M11 4.5v5M21 4.5v5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M16 15.6c1.9 2.3 2.9 3.9 2.9 5.1a2.9 2.9 0 0 1-5.8 0c0-1.2 1-2.8 2.9-5.1z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Smiling baby face outline — Baby Care tile. */
export function BabySmileIcon({ size = 32, color = '#FFFFFF' }: LineIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="17" r="11" stroke={color} strokeWidth={1.8} />
      <Path
        d="M16 6c-1.6-1.4-1-3.4.8-3.2M11.6 21c2.4 2.4 6.4 2.4 8.8 0"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Circle cx="12" cy="15.6" r="1.4" fill={color} />
      <Circle cx="20" cy="15.6" r="1.4" fill={color} />
    </Svg>
  );
}

/** Brain with a sparkle — Ask Nneka tile. */
export function BrainSparkIcon({
  size = 32,
  color = '#FFFFFF',
  spark = '#F6A93B',
}: LineIconProps & { spark?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path
        d="M15.4 6.6c-1-1.6-3.6-1.8-4.8-.2-2-.2-3.6 1.6-3 3.6-1.8.8-2.4 3-1.2 4.6-1.2 1.4-.8 3.8 1 4.6-.4 2.2 1.4 4 3.4 3.6.8 1.8 3.2 2.2 4.6.8V6.6zM16.6 6.6c1-1.6 3.6-1.8 4.8-.2 2-.2 3.6 1.6 3 3.6 1.8.8 2.4 3 1.2 4.6 1.2 1.4.8 3.8-1 4.6.4 2.2-1.4 4-3.4 3.6-.8 1.8-3.2 2.2-4.6.8V6.6z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path
        d="M10.4 11.4h2.4l1.2 1.6M9.6 16.2h3.6M21.6 11.4h-2.4L18 13M22.4 16.2h-3.6M12 20.4l1.6-1.4M20 20.4l-1.6-1.4"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M27.5 1.8l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"
        fill={spark}
      />
    </Svg>
  );
}

/** Chat bubble with a sparkle — Ask Nneka tile. */
export function ChatSparkIcon({
  size = 32,
  color = '#FFFFFF',
  spark = '#FFFFFF',
}: LineIconProps & { spark?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <Path
        d="M15 6.5C9 6.5 4.5 10.3 4.5 15c0 2.5 1.2 4.7 3.2 6.2L6.8 26l4.8-2.4c1.1.3 2.2.4 3.4.4 6 0 10.5-3.8 10.5-8.5 0-.6-.1-1.2-.2-1.7"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="10.4" cy="15.2" r="1.3" fill={color} />
      <Circle cx="15" cy="15.2" r="1.3" fill={color} />
      <Circle cx="19.6" cy="15.2" r="1.3" fill={color} />
      <Path
        d="M25 2.5l1.1 2.9 2.9 1.1-2.9 1.1L25 10.5l-1.1-2.9L21 6.5l2.9-1.1z"
        stroke={spark}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Doctor bust with stethoscope — Talk to a Doctor card. */
export function DoctorLineIcon({ size = 44, color = '#5A0A23' }: LineIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44" fill="none">
      <Circle cx="22" cy="13" r="7" stroke={color} strokeWidth={2} />
      <Path
        d="M7 40v-4c0-6 4.5-10.5 10.5-11.5L22 30l4.5-5.5C32.5 25.5 37 30 37 36v4"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M15.5 25v5.5a3.5 3.5 0 0 0 7 0M28.5 25v6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Circle cx="28.5" cy="33.5" r="2.5" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

/** Clipboard checklist — Birth Plan card. */
export function ChecklistLineIcon({ size = 44, color = '#5A0A23' }: LineIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44" fill="none">
      <Path
        d="M15 8h-4a3 3 0 0 0-3 3v26a3 3 0 0 0 3 3h22a3 3 0 0 0 3-3V11a3 3 0 0 0-3-3h-4"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17 5h10a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 27 11H17a1.5 1.5 0 0 1-1.5-1.5v-3A1.5 1.5 0 0 1 17 5z"
        stroke={color}
        strokeWidth={2}
      />
      <Path
        d="M13.5 19l2 2 3.5-3.5M13.5 28l2 2 3.5-3.5M23 19.5h8M23 28.5h8"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Ultrasound scan monitor — Next Visit row. */
export function ScanIcon({ size = 22, color = '#5A0A23' }: LineIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.5 5.5h17v11h-17zM9 20h6M12 16.5V20"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M7 14c1-3.2 2.8-5 5-5s4 1.8 5 5"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Baby face with pacifier — matches dashboard Baby Care tile. */
export function BabyFaceIcon({
  size = 20,
  color = '#5C1848',
  cutout = '#FDE8EA',
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="11.2" r="8.2" fill={color} />
      <Circle cx="9.1" cy="10.2" r="1.05" fill={cutout} />
      <Circle cx="14.9" cy="10.2" r="1.05" fill={cutout} />
      <Path
        fill={cutout}
        d="M12 13.1c1.55 0 2.7 1.05 2.7 2.35 0 .95-.75 1.75-1.75 2.05v1.3h-1.9v-1.3c-1-.3-1.75-1.1-1.75-2.05 0-1.3 1.15-2.35 2.7-2.35z"
      />
      <Circle cx="12" cy="15.15" r="1.15" fill={color} />
    </Svg>
  );
}
