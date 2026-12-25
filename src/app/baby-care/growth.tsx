import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgGrad,
  Path,
  Polyline,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';

import { appAlert, DateField, Text } from '@/components/ui';
import {
  BabyFaceLineIcon,
  BarsIcon,
  FemaleIcon,
  HeadIcon,
  MaleIcon,
  RulerIcon,
  ScaleIcon,
} from '@/components/babyCare/BabyCareIcons';
import {
  BabyCareScreen,
  Banner,
  BCard,
  EduNote,
  FieldLabel,
  MeasureInput,
  MoreMenu,
  NeedsBabyCard,
  PrimaryButton,
  SectionTitle,
  SegmentedTabs,
  TipCard,
} from '@/components/babyCare/parts';
import { BC, H_PAD, SCREEN_WIDTH, SERIF, s } from '@/components/babyCare/theme';
import { addGrowthLog, deleteGrowthLog, listGrowthLogs } from '@/features/babyCare/api';
import { useBaby } from '@/features/babyCare/useBaby';
import { friendlyAge } from '@/lib/babyCare/age';
import {
  growthSeries,
  latestWithChange,
  metricValue,
  parseMeasurement,
  type ChartMetric,
  type GrowthPoint,
} from '@/lib/babyCare/tracking';
import type { BabyGrowthLog, Pregnancy } from '@/types/database';

const heroImg = require('../../../assets/images/baby-care/baby-growth-hero.jpg');

const METRIC_META: Record<ChartMetric, { label: string; unit: string }> = {
  weightKg: { label: 'Weight', unit: 'kg' },
  lengthCm: { label: 'Height', unit: 'cm' },
  headCm: { label: 'Head Circ.', unit: 'cm' },
  bmi: { label: 'Body Mass Index', unit: '' },
};

export default function GrowthTrackerScreen() {
  const router = useRouter();
  const [logs, setLogs] = useState<BabyGrowthLog[]>([]);
  const loadLogs = useCallback(async (b: Pregnancy) => setLogs(await listGrowthLogs(b.id)), []);
  const { userId, baby, loading, error, setError, reload } = useBaby(loadLogs);

  const [metric, setMetric] = useState<ChartMetric>('weightKg');
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [weight, setWeight] = useState('');
  const [length, setLength] = useState('');
  const [head, setHead] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const series = useMemo(
    () =>
      growthSeries(
        baby?.birth_date
          ? {
              date: baby.birth_date,
              weightKg: baby.birth_weight_kg == null ? null : Number(baby.birth_weight_kg),
              lengthCm: baby.birth_length_cm == null ? null : Number(baby.birth_length_cm),
            }
          : null,
        logs
      ),
    [baby, logs]
  );
  const openAdd = () => {
    setDate(format(new Date(), 'yyyy-MM-dd'));
    setWeight('');
    setLength('');
    setHead('');
    setFormError(null);
    setSheetOpen(true);
  };

  const save = async () => {
    if (!userId || !baby) return;
    const w = parseMeasurement(weight, 0.3, 40);
    const l = parseMeasurement(length, 20, 130);
    const h = parseMeasurement(head, 20, 60);
    if (w === undefined || l === undefined || h === undefined) {
      setFormError('Check the numbers: weight in kg (e.g. 6.4), height and head in cm (e.g. 62).');
      return;
    }
    if (w == null && l == null && h == null) {
      setFormError('Enter at least one measurement.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await addGrowthLog({
        userId,
        pregnancyId: baby.id,
        measuredOn: date,
        weightKg: w,
        lengthCm: l,
        headCm: h,
      });
      setSheetOpen(false);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not save the measurement.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (log: BabyGrowthLog) =>
    appAlert('Delete this measurement?', format(parseISO(log.measured_on), 'd MMM yyyy'), [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void deleteGrowthLog(log.id)
            .then(reload)
            .catch((e) => setError(e instanceof Error ? e.message : 'Could not delete.')),
      },
    ]);

  const weightNow = latestWithChange(series, 'weightKg');
  const lengthNow = latestWithChange(series, 'lengthCm');
  const headNow = latestWithChange(series, 'headCm');

  const pillFor = (now: ReturnType<typeof latestWithChange>, unit: string) => {
    if (!now) return 'Not yet';
    if (now.change != null) return `${now.change >= 0 ? '+' : ''}${now.change} ${unit}`;
    return now.date === baby?.birth_date ? 'At birth' : format(parseISO(now.date), 'd MMM');
  };

  const tip =
    weightNow?.change == null
      ? {
          title: 'Start your growth log',
          body: 'Add measurements after each clinic weigh-in to follow your baby’s progress.',
          tone: 'neutral' as const,
        }
      : weightNow.change > 0
        ? {
            title: 'Weight is going up',
            body: 'Keep going to clinic weigh-ins so your health worker can check it against healthy ranges.',
            tone: 'good' as const,
          }
        : {
            title: 'Weight has not gone up',
            body: 'Show these measurements to your health worker at your next visit, or sooner if you are worried.',
            tone: 'warn' as const,
          };

  return (
    <BabyCareScreen
      titleIcon={<BabyFaceLineIcon size={s(30)} />}
      actions={[{ ios: 'ellipsis', android: 'more_horiz', label: 'More options', onPress: () => setMenuOpen(true) }]}
    >
      <View style={styles.hero}>
        <View style={styles.heroArc}>
          <Image source={heroImg} style={styles.heroImg} resizeMode="cover" />
        </View>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>Growth{'\n'}Tracker</Text>
          <Text style={styles.heroSub}>
            Track your baby’s weight, height and head size over time.
          </Text>
          <View style={styles.goldBar} />
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={BC.plum} style={styles.loader} />
      ) : !baby ? (
        <NeedsBabyCard feature="the growth tracker" />
      ) : (
        <>
          <View style={styles.infoCard}>
            <View style={styles.infoMain}>
              <SymbolView
                name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
                tintColor={BC.plum}
                size={s(28)}
              />
              <View>
                <Text style={styles.infoLabel}>Age</Text>
                <Text style={styles.infoValue}>{friendlyAge(baby.birth_date!).replace(/ old$/, '')}</Text>
              </View>
            </View>
            {baby.baby_sex === 'boy' || baby.baby_sex === 'girl' ? (
              <>
                <View style={styles.infoDivider} />
                <View style={styles.infoSex}>
                  {baby.baby_sex === 'boy' ? <MaleIcon size={s(24)} /> : <FemaleIcon size={s(24)} />}
                  <Text style={styles.infoSexText}>{baby.baby_sex === 'boy' ? 'Boy' : 'Girl'}</Text>
                </View>
              </>
            ) : null}
          </View>

          <View style={styles.statRow}>
            <MetricTile
              icon={<ScaleIcon size={s(22)} />}
              label="Weight"
              value={weightNow ? `${weightNow.value} kg` : '—'}
              pill={pillFor(weightNow, 'kg')}
            />
            <MetricTile
              icon={<RulerIcon size={s(22)} />}
              label="Height"
              value={lengthNow ? `${lengthNow.value} cm` : '—'}
              pill={pillFor(lengthNow, 'cm')}
            />
            <MetricTile
              icon={<HeadIcon size={s(22)} />}
              label="Head Circ."
              value={headNow ? `${headNow.value} cm` : '—'}
              pill={pillFor(headNow, 'cm')}
            />
          </View>

          <SegmentedTabs<ChartMetric>
            value={metric}
            onChange={setMetric}
            light
            options={[
              { value: 'weightKg', label: 'Weight' },
              { value: 'lengthCm', label: 'Height' },
              { value: 'headCm', label: 'Head Circ.' },
              { value: 'bmi', label: 'Body Mass Index' },
            ]}
          />

          <BCard style={styles.chartCard}>
            <GrowthChart series={series} metric={metric} birthDate={baby.birth_date!} />
          </BCard>

          <TipCard
            icon={<BarsIcon size={s(30)} color={tip.tone === 'warn' ? BC.warn : BC.plum} />}
            title={tip.title}
            body={tip.body}
            right={
              tip.tone === 'good' ? (
                <View style={styles.checkBadge}>
                  <SymbolView
                    name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                    tintColor={BC.card}
                    size={s(14)}
                    weight="bold"
                  />
                </View>
              ) : null
            }
          />

          <PrimaryButton title="Add New Measurement" onPress={openAdd} />

          {error ? <Banner tone="danger" message={error} /> : null}

          {logs.length > 0 || baby.birth_weight_kg != null || baby.birth_length_cm != null ? (
            <>
              <SectionTitle title="History" />
              {[...logs].reverse().map((log) => (
                <HistoryRow
                  key={log.id}
                  date={log.measured_on}
                  weightKg={log.weight_kg}
                  lengthCm={log.length_cm}
                  headCm={log.head_cm}
                  onDelete={() => confirmDelete(log)}
                />
              ))}
              {baby.birth_weight_kg != null || baby.birth_length_cm != null ? (
                <HistoryRow
                  date={baby.birth_date!}
                  label="Birth"
                  weightKg={baby.birth_weight_kg}
                  lengthCm={baby.birth_length_cm}
                  headCm={null}
                />
              ) : null}
            </>
          ) : null}

          <EduNote>
            Your clinic plots these on your child’s health card against healthy ranges. Tell a health worker if
            your baby stops gaining weight or loses weight.
          </EduNote>
        </>
      )}

      <MoreMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={[
          { label: 'Add New Measurement', ios: 'plus.circle', android: 'add_circle', onPress: openAdd },
          { label: 'Baby details', ios: 'person.crop.circle', android: 'account_circle', onPress: () => router.push('/baby-care') },
        ]}
      />

      <Modal transparent animationType="slide" visible={sheetOpen} onRequestClose={() => setSheetOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetOpen(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Add New Measurement</Text>
            <View style={styles.field}>
              <FieldLabel>Date measured</FieldLabel>
              <DateField
                value={date}
                onChange={setDate}
                accessibilityLabel="Date measured"
                maximumDate={new Date()}
                minimumDate={baby?.birth_date ? parseISO(`${baby.birth_date}T12:00:00`) : undefined}
              />
            </View>
            <View style={styles.row}>
              <View style={[styles.field, styles.flex]}>
                <FieldLabel>Weight (kg)</FieldLabel>
                <MeasureInput
                  icon={<ScaleIcon size={s(18)} />}
                  value={weight}
                  onChangeText={setWeight}
                  placeholder="e.g. 6.2"
                  accessibilityLabel="Weight in kilograms"
                />
              </View>
              <View style={[styles.field, styles.flex]}>
                <FieldLabel>Height (cm)</FieldLabel>
                <MeasureInput
                  icon={<RulerIcon size={s(18)} />}
                  value={length}
                  onChangeText={setLength}
                  placeholder="e.g. 62.5"
                  accessibilityLabel="Height in centimetres"
                />
              </View>
            </View>
            <View style={styles.field}>
              <FieldLabel>Head circumference (cm, optional)</FieldLabel>
              <MeasureInput
                icon={<HeadIcon size={s(18)} />}
                value={head}
                onChangeText={setHead}
                placeholder="e.g. 40.1"
                accessibilityLabel="Head circumference in centimetres"
              />
            </View>
            {formError ? <Banner tone="danger" message={formError} /> : null}
            <PrimaryButton title="Save Measurement" icon="none" loading={saving} onPress={() => void save()} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </BabyCareScreen>
  );
}

function MetricTile({ icon, label, value, pill }: { icon: ReactNode; label: string; value: string; pill: string }) {
  return (
    <View style={styles.statTile}>
      {icon}
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <View style={styles.statPill}>
        <Text style={styles.statPillText} numberOfLines={1}>
          {pill}
        </Text>
      </View>
    </View>
  );
}

function HistoryRow({
  date,
  label,
  weightKg,
  lengthCm,
  headCm,
  onDelete,
}: {
  date: string;
  label?: string;
  weightKg: number | null;
  lengthCm: number | null;
  headCm: number | null;
  onDelete?: () => void;
}) {
  return (
    <View style={styles.historyRow}>
      <View style={styles.flex}>
        <Text style={styles.historyDate}>
          {format(parseISO(date), 'd MMM yyyy')}
          {label ? `  ·  ${label}` : ''}
        </Text>
        <Text style={styles.historyValues}>
          {[
            weightKg != null ? `${Number(weightKg)} kg` : null,
            lengthCm != null ? `${Number(lengthCm)} cm` : null,
            headCm != null ? `head ${Number(headCm)} cm` : null,
          ]
            .filter(Boolean)
            .join('  ·  ')}
        </Text>
      </View>
      {onDelete ? (
        <Pressable onPress={onDelete} hitSlop={10} accessibilityRole="button" accessibilityLabel="Delete measurement">
          <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} tintColor={BC.muted} size={s(18)} />
        </Pressable>
      ) : null}
    </View>
  );
}

const CHART_W = SCREEN_WIDTH - H_PAD * 2 - s(20);
const CHART_H = s(180);
const PAD = { l: s(50), r: s(24), t: s(30), b: s(30) };
const DAYS_PER_MONTH = 30.4375;

function GrowthChart({
  series,
  metric,
  birthDate,
}: {
  series: GrowthPoint[];
  metric: ChartMetric;
  birthDate: string;
}) {
  const { label, unit } = METRIC_META[metric];
  const birth = parseISO(birthDate);
  const points = series
    .map((p) => ({ x: differenceInCalendarDays(parseISO(p.date), birth), y: metricValue(p, metric) }))
    .filter((p): p is { x: number; y: number } => p.y != null);
  if (points.length === 0) {
    return (
      <Text style={styles.emptyChart}>
        {metric === 'bmi'
          ? 'Add weight and height on the same day to see Body Mass Index.'
          : `Add a ${label.toLowerCase()} measurement to start your baby’s chart.`}
      </Text>
    );
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs, minX + Math.ceil(DAYS_PER_MONTH));
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const yStep = Math.max(1, Math.ceil((hi - lo + 2) / 5));
  const rawMinY = Math.floor(lo / yStep) * yStep;
  const minY = Math.max(0, lo - rawMinY < yStep * 0.25 ? rawMinY - yStep : rawMinY);
  const maxY = Math.ceil(hi / yStep) * yStep + yStep;
  const yTicks: number[] = [];
  for (let v = minY; v <= maxY; v += yStep) yTicks.push(v);
  const xTicks = monthTicks(minX, maxX);

  const w = CHART_W - PAD.l - PAD.r;
  const h = CHART_H - PAD.t - PAD.b;
  const bottom = PAD.t + h;
  const px = (x: number) => PAD.l + ((x - minX) / (maxX - minX)) * w;
  const py = (y: number) => PAD.t + h - ((y - minY) / (maxY - minY)) * h;
  const coords = points.map((p) => `${px(p.x)},${py(p.y)}`).join(' ');
  const area = `M ${px(xs[0])} ${bottom} L ${points.map((p) => `${px(p.x)} ${py(p.y)}`).join(' L ')} L ${px(xs[xs.length - 1])} ${bottom} Z`;

  const last = points[points.length - 1];
  const lastX = px(last.x);
  const lastY = py(last.y);
  const pillText = unit ? `${last.y} ${unit}` : `${last.y}`;
  const pillW = pillText.length * s(7.6) + s(20);
  const pillH = s(26);
  const pillX = Math.min(Math.max(lastX - pillW / 2, PAD.l), CHART_W - pillW - 2);
  const pillY = Math.max(2, lastY - pillH - s(14));
  const fmt = (v: number) => (unit ? `${v} ${unit}` : `${v}`);

  return (
    <Svg width={CHART_W} height={CHART_H} accessibilityLabel={`${label} chart`}>
      <Defs>
        <SvgGrad id="areaFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#B4527F" stopOpacity="0.32" />
          <Stop offset="1" stopColor="#B4527F" stopOpacity="0.06" />
        </SvgGrad>
      </Defs>
      {yTicks.map((v) => (
        <Line
          key={`h${v}`}
          x1={PAD.l}
          x2={CHART_W - PAD.r}
          y1={py(v)}
          y2={py(v)}
          stroke="#EADBDC"
          strokeWidth={1}
          strokeDasharray="3 4"
        />
      ))}
      {xTicks.map((t) => (
        <Line
          key={`v${t.day}`}
          x1={px(t.day)}
          x2={px(t.day)}
          y1={PAD.t - s(6)}
          y2={bottom}
          stroke="#EADBDC"
          strokeWidth={1}
          strokeDasharray="3 4"
        />
      ))}
      <Line x1={PAD.l} x2={PAD.l} y1={PAD.t - s(6)} y2={bottom} stroke="#CDB9C0" strokeWidth={1.2} />
      <Line x1={PAD.l} x2={CHART_W - PAD.r} y1={bottom} y2={bottom} stroke="#CDB9C0" strokeWidth={1.2} />
      {yTicks.map((v) => (
        <SvgText key={`l${v}`} x={PAD.l - s(8)} y={py(v) + s(4)} fontSize={s(12)} fill={BC.ink} textAnchor="end">
          {fmt(v)}
        </SvgText>
      ))}
      {xTicks.map((t) => (
        <SvgText
          key={`x${t.day}`}
          x={px(t.day)}
          y={CHART_H - s(8)}
          fontSize={s(12.5)}
          fontWeight="600"
          fill={BC.ink}
          textAnchor="middle"
        >
          {t.label}
        </SvgText>
      ))}
      {points.length > 1 ? <Path d={area} fill="url(#areaFill)" /> : null}
      {points.length > 1 ? (
        <Polyline points={coords} fill="none" stroke={BC.plum} strokeWidth={2.2} strokeLinejoin="round" />
      ) : null}
      {points.slice(0, -1).map((p, i) => (
        <Circle key={i} cx={px(p.x)} cy={py(p.y)} r={s(4.5)} fill={BC.plum} />
      ))}
      <Circle cx={lastX} cy={lastY} r={s(6.5)} fill={BC.card} stroke={BC.plum} strokeWidth={2.5} />
      <Rect x={pillX} y={pillY} width={pillW} height={pillH} rx={s(8)} fill={BC.plum} />
      <Path
        d={`M ${lastX - s(6)} ${pillY + pillH - 0.5} L ${lastX} ${pillY + pillH + s(6)} L ${lastX + s(6)} ${pillY + pillH - 0.5} Z`}
        fill={BC.plum}
      />
      <SvgText
        x={pillX + pillW / 2}
        y={pillY + s(17.5)}
        fontSize={s(13)}
        fontWeight="700"
        fill={BC.card}
        textAnchor="middle"
      >
        {pillText}
      </SvgText>
    </Svg>
  );
}

/** Labels at Birth and each month (or year) of age that falls inside the plotted range, max ~5. */
function monthTicks(minDay: number, maxDay: number): { day: number; label: string }[] {
  const firstMonth = Math.ceil(minDay / DAYS_PER_MONTH);
  const lastMonth = Math.floor(maxDay / DAYS_PER_MONTH);
  const span = Math.max(1, lastMonth - firstMonth);
  const step = Math.max(1, Math.ceil(span / 4));
  const ticks: { day: number; label: string }[] = [];
  for (let m = firstMonth; m <= lastMonth; m += step) {
    const label = m === 0 ? 'Birth' : m % 12 === 0 ? `${m / 12}y` : `${m}m`;
    ticks.push({ day: Math.round(m * DAYS_PER_MONTH), label });
  }
  if (ticks.length < 2) {
    return [
      { day: minDay, label: minDay === 0 ? 'Birth' : `${Math.round(minDay / 7)}w` },
      { day: maxDay, label: `${Math.max(1, Math.round(maxDay / 7))}w` },
    ];
  }
  return ticks;
}

const styles = StyleSheet.create({
  loader: { marginTop: s(40) },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: s(12) },
  field: { gap: s(8) },

  hero: {
    height: s(168),
    marginRight: -H_PAD,
    marginTop: -s(10),
    marginBottom: -s(6),
    overflow: 'hidden',
  },
  heroArc: {
    position: 'absolute',
    right: -s(44),
    top: -s(4),
    width: s(236),
    height: s(236),
    borderRadius: s(118),
    backgroundColor: BC.peach,
    overflow: 'hidden',
  },
  heroImg: { width: '100%', height: '100%' },
  heroCopy: { width: '60%', paddingTop: s(8), gap: s(6) },
  heroTitle: {
    fontFamily: SERIF,
    color: BC.plumDeep,
    fontSize: s(34),
    lineHeight: s(37),
    fontWeight: '700',
  },
  heroSub: { color: BC.ink, fontSize: s(13), lineHeight: s(17.5) },
  goldBar: { width: s(48), height: s(3.5), borderRadius: s(2), backgroundColor: BC.gold },

  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBEDE4',
    borderRadius: s(16),
    borderWidth: 1,
    borderColor: '#F3DDD3',
    paddingVertical: s(8),
    paddingHorizontal: s(18),
  },
  infoMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: s(16) },
  infoLabel: { color: BC.ink, fontSize: s(13), fontWeight: '500' },
  infoValue: { color: BC.plumDeep, fontSize: s(17), fontWeight: '800' },
  infoDivider: { width: 1, height: s(36), backgroundColor: '#E6CFC8', marginHorizontal: s(14) },
  infoSex: { flexDirection: 'row', alignItems: 'center', gap: s(12), paddingHorizontal: s(18) },
  infoSexText: { color: BC.ink, fontSize: s(15), fontWeight: '600' },

  statRow: { flexDirection: 'row', gap: s(8), marginTop: -s(2) },
  statTile: {
    flex: 1,
    backgroundColor: '#F8E4E4',
    borderRadius: s(15),
    borderWidth: 1,
    borderColor: '#F1D5D8',
    paddingTop: s(9),
    paddingBottom: s(8),
    paddingHorizontal: s(6),
    alignItems: 'center',
    gap: s(1),
  },
  statLabel: { color: BC.ink, fontSize: s(12.5), fontWeight: '500', marginTop: s(2) },
  statValue: { color: BC.plumDeep, fontSize: s(18), fontWeight: '800' },
  statPill: {
    marginTop: s(3),
    backgroundColor: '#F1D3D7',
    borderRadius: s(9),
    paddingHorizontal: s(10),
    paddingVertical: s(2),
    maxWidth: '100%',
  },
  statPillText: { color: BC.ink, fontSize: s(11), fontWeight: '600' },

  chartCard: { paddingHorizontal: s(10), paddingVertical: s(4), alignItems: 'center' },
  emptyChart: { color: BC.muted, fontSize: s(14), lineHeight: s(20), textAlign: 'center', paddingVertical: s(18) },
  checkBadge: {
    width: s(30),
    height: s(30),
    borderRadius: s(15),
    backgroundColor: BC.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },

  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    backgroundColor: BC.card,
    borderRadius: s(14),
    borderWidth: 1,
    borderColor: BC.border,
    padding: s(14),
  },
  historyDate: { color: BC.ink, fontSize: s(15), fontWeight: '700' },
  historyValues: { color: BC.muted, fontSize: s(13.5), marginTop: s(2) },

  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,16,42,0.35)' },
  sheet: {
    backgroundColor: BC.card,
    borderTopLeftRadius: s(24),
    borderTopRightRadius: s(24),
    padding: s(20),
    paddingBottom: s(34),
    gap: s(14),
  },
  sheetTitle: { color: BC.plumDeep, fontSize: s(20), fontWeight: '800' },
});
