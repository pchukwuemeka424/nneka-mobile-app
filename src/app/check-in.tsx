import { useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import Svg, { Circle, Path } from 'react-native-svg';

import { HeartPulseIcon } from '@/components/home/HomeIcons';
import { HeaderBack, Screen, Text } from '@/components/ui';
import { home as C } from '@/constants/homeDesign';
import { createCheckIn } from '@/features/checkins/api';
import { ENERGY_LABELS, MOOD_LABELS } from '@/features/checkins/labels';
import { syncRemindersAfterChange } from '@/lib/notifications/reminders/current';
import { formatPregnancyWeekDay } from '@/lib/pregnancy/calculations';
import {
  CHECKIN_FORM_SYMPTOMS,
  CHECKIN_SYMPTOMS,
  evaluateCheckInSafety,
  type SafetyPrompt,
} from '@/features/checkins/safety';
import {
  sanitizeDigits,
  sanitizeWeightInput,
  validateCheckInVitals,
} from '@/features/checkins/validation';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';

const checkinHero = require('../../assets/images/home/checkin-hero-circle.png');
const PAGE_PAD = 16;
const PLUM = '#690F44';
const TITLE = '#1A1A2E';
const BG = '#FAF8F9';

type MoodKind = 'great' | 'good' | 'okay' | 'tired' | 'unwell';

const MOOD_OPTIONS: { value: number; kind: MoodKind }[] = [
  { value: 5, kind: 'great' },
  { value: 4, kind: 'good' },
  { value: 3, kind: 'okay' },
  { value: 2, kind: 'tired' },
  { value: 1, kind: 'unwell' },
];

const ENERGY_OPTIONS = [1, 2, 3, 4, 5] as const;

function formatToday() {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function PregnantIcon({ color = '#fff', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="4.2" r="2.1" stroke={color} strokeWidth={1.7} />
      <Path
        d="M9.2 9.2c.7-1.2 1.7-1.9 2.8-1.9 1.6 0 2.8 1 3.4 2.4.7 1.6.6 3.5-.2 5.1l-.5 1.1v5.3"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M9.2 9.2C8 10.6 7.4 12.4 7.6 14.2c.2 1.6 1 3 2.2 4v2"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M14.7 15.8c1.3.2 2.5.9 3.3 2"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function MoodFace({ kind, color }: { kind: MoodKind; color: string }) {
  if (kind === 'great') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
        <Circle cx="9" cy="10" r="1.15" fill={color} />
        <Circle cx="15" cy="10" r="1.15" fill={color} />
        <Path
          d="M8.2 14c1.1 1.6 2.5 2.4 3.8 2.4S14.7 15.6 15.8 14"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  if (kind === 'good') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
        <Circle cx="9" cy="10" r="1.15" fill={color} />
        <Circle cx="15" cy="10" r="1.15" fill={color} />
        <Path
          d="M8.6 14.4c.9 1 2.1 1.5 3.4 1.5s2.5-.5 3.4-1.5"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  if (kind === 'okay') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
        <Circle cx="9" cy="10" r="1.15" fill={color} />
        <Circle cx="15" cy="10" r="1.15" fill={color} />
        <Path d="M8.8 15h6.4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === 'tired') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
        <Path d="M7.8 10.2h2.6M13.6 10.2h2.6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
        <Path d="M8.5 15h7" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
      <Circle cx="9" cy="10" r="1.15" fill={color} />
      <Circle cx="15" cy="10" r="1.15" fill={color} />
      <Path
        d="M8.2 16.2c1.1-1.5 2.5-2.2 3.8-2.2s2.7.7 3.8 2.2"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export default function CheckInTab() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const profile = useAuthStore((s) => s.profile);
  const pregnancy = usePregnancyStore((s) => s.pregnancy);
  const snapshot = usePregnancyStore((s) => s.snapshot);

  const [mood, setMood] = useState(4);
  const [energy, setEnergy] = useState(3);
  const [pain, setPain] = useState(0);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [otherSymptom, setOtherSymptom] = useState('');
  const [notes, setNotes] = useState('');
  const [weight, setWeight] = useState('');
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SafetyPrompt | null>(null);

  const firstName = profile?.full_name?.split(' ')[0] || 'Mama';
  const weekLine = snapshot
    ? formatPregnancyWeekDay(
        snapshot.gestationalAgeWeeks,
        snapshot.gestationalAgeWeekRemainderDays
      )
    : pregnancy
      ? 'In progress'
      : 'Not set';

  const formSymptoms = CHECKIN_FORM_SYMPTOMS.map(
    (id) => CHECKIN_SYMPTOMS.find((s) => s.id === id)!
  );

  const parsedVitals = useMemo(
    () => validateCheckInVitals({ systolic, diastolic, weight }),
    [systolic, diastolic, weight]
  );

  const safetyPreview = useMemo(
    () =>
      evaluateCheckInSafety({
        symptoms,
        pain,
        systolicBp: parsedVitals.ok ? parsedVitals.systolicBp : undefined,
        diastolicBp: parsedVitals.ok ? parsedVitals.diastolicBp : undefined,
      }),
    [symptoms, pain, parsedVitals]
  );

  const toggleSymptom = (id: string) => {
    setSymptoms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetAll = () => {
    setMood(4);
    setEnergy(3);
    setPain(0);
    setSymptoms([]);
    setOtherSymptom('');
    setNotes('');
    setWeight('');
    setSystolic('');
    setDiastolic('');
    setError(null);
    setResult(null);
    setLoading(false);
  };

  const save = async () => {
    if (!userId || !pregnancy?.id) {
      setError('We could not find your pregnancy. Please set up your pregnancy first.');
      return;
    }
    const vitals = validateCheckInVitals({ systolic, diastolic, weight });
    if (!vitals.ok) {
      setError(vitals.message);
      return;
    }

    const note = [otherSymptom.trim(), notes.trim()].filter(Boolean).join(' · ');
    setLoading(true);
    setError(null);
    try {
      const prompt = evaluateCheckInSafety({
        symptoms,
        pain,
        systolicBp: vitals.systolicBp,
        diastolicBp: vitals.diastolicBp,
      });
      await createCheckIn({
        userId,
        pregnancyId: pregnancy.id,
        mood,
        energy,
        pain,
        wellbeingNote: note || undefined,
        symptoms,
        systolicBp: vitals.systolicBp,
        diastolicBp: vitals.diastolicBp,
        weightKg: vitals.weightKg,
      });
      syncRemindersAfterChange();
      setResult(prompt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your check-in. Try again.');
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    const tone =
      result.level === 'red'
        ? { bg: '#F9E8E6', accent: C.sos, title: 'Please get care now' }
        : result.level === 'amber'
          ? { bg: '#FBF3E0', accent: '#B7791F', title: 'Talk to your doctor today' }
          : { bg: '#E8F3EC', accent: '#2F6F4E', title: `Saved, ${firstName}` };

    return (
      <Screen style={styles.safe} contentStyle={styles.screen}>
        <View style={[styles.resultCard, { backgroundColor: tone.bg }]}>
          <View style={[styles.resultIcon, { backgroundColor: tone.accent }]}>
            <SymbolView
              name={{
                ios: result.level === 'none' ? 'checkmark.circle.fill' : 'exclamationmark.triangle.fill',
                android: 'check_circle',
                web: 'check_circle',
              }}
              tintColor={C.white}
              size={26}
            />
          </View>
          <Text style={styles.resultTitle}>{tone.title}</Text>
          <Text style={styles.resultBody}>{result.message}</Text>
        </View>

        {result.level !== 'none' ? (
          <Pressable
            onPress={() => router.push('/sos')}
            style={({ pressed }) => [styles.sosBtn, pressed && styles.pressed]}
          >
            <Text style={styles.saveText}>Open SOS help</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={({ pressed }) => [pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <LinearGradient
            colors={['#6B1248', '#5E0B3C', '#4A0830']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.saveBtn}
          >
            <Text style={styles.saveText}>Back to home</Text>
          </LinearGradient>
        </Pressable>
        <Pressable
          onPress={resetAll}
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryText}>New check-in</Text>
        </Pressable>
      </Screen>
    );
  }

  return (
    <Screen style={styles.safe} contentStyle={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.form}
      >
        <HeaderBack />

        {/* Hero: title left, mom photo overlaps status bar like design */}
        <View style={styles.heroBlock}>
          <View style={styles.titleRow}>
            <View style={styles.titleCopy}>
              <Text style={styles.title}>Daily check-in</Text>
              <Text style={styles.subtitle}>
                Takes about a minute. Tell us how you feel and we will flag anything that needs care.
              </Text>
            </View>
          </View>

          <View style={styles.statusBar}>
            <View style={styles.statusCol}>
              <SymbolView
                name={{ ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }}
                tintColor={C.white}
                size={16}
              />
              <View style={styles.statusCopy}>
                <Text style={styles.statusLabel}>Today</Text>
                <Text style={styles.statusValue} numberOfLines={1}>
                  {formatToday()}
                </Text>
              </View>
            </View>
            <View style={styles.statusDivider} />
            <View style={styles.statusCol}>
              <PregnantIcon color={C.white} size={18} />
              <View style={styles.statusCopy}>
                <Text style={styles.statusLabel}>Pregnancy</Text>
                <Text style={styles.statusValue} numberOfLines={1}>
                  {weekLine}
                </Text>
              </View>
            </View>
          </View>

          <Image
            source={checkinHero}
            style={styles.heroPhoto}
            resizeMode="cover"
            pointerEvents="none"
          />
        </View>

        {/* Mood */}
        <View style={styles.card}>
          <SectionHeader
            icon={<HeartPulseIcon size={16} color={PLUM} cutout={C.white} />}
            title="How are you feeling today?"
          />
          <View style={styles.moodRow}>
            {MOOD_OPTIONS.map((opt) => {
              const on = mood === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setMood(opt.value)}
                  accessibilityLabel={MOOD_LABELS[opt.value]}
                  style={({ pressed }) => [
                    styles.moodChip,
                    on && styles.moodChipOn,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  {on ? (
                    <View style={styles.moodCheckBadge}>
                      <SymbolView
                        name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                        tintColor={PLUM}
                        size={10}
                      />
                    </View>
                  ) : null}
                  <MoodFace kind={opt.kind} color={on ? C.white : PLUM} />
                  <Text
                    style={[styles.moodLabel, on && styles.moodLabelOn]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {MOOD_LABELS[opt.value]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Energy */}
        <View style={styles.card}>
          <SectionHeader
            icon={
              <SymbolView
                name={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }}
                tintColor={PLUM}
                size={15}
              />
            }
            title="Your energy today"
          />
          <View style={styles.chipRow}>
            {ENERGY_OPTIONS.map((value) => {
              const on = energy === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setEnergy(value)}
                  style={({ pressed }) => [
                    styles.energyChip,
                    on && styles.energyChipOn,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.energyText, on && styles.energyTextOn]}>
                    {ENERGY_LABELS[value]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Pain */}
        <View style={styles.card}>
          <SectionHeader
            icon={
              <SymbolView
                name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }}
                tintColor={PLUM}
                size={15}
              />
            }
            title="Any pain?"
          />
          <Text style={styles.painHint}>0 means no pain, 10 means the worst pain you can imagine.</Text>
          <View style={styles.stepper}>
            <Pressable
              onPress={() => setPain((p) => Math.max(0, p - 1))}
              style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Less pain"
            >
              <SymbolView
                name={{ ios: 'minus', android: 'remove', web: 'remove' }}
                tintColor={PLUM}
                size={18}
              />
            </Pressable>
            <Text style={styles.stepValue} accessibilityLiveRegion="polite">
              {pain}
              <Text style={styles.stepUnit}> / 10</Text>
            </Text>
            <Pressable
              onPress={() => setPain((p) => Math.min(10, p + 1))}
              style={({ pressed }) => [styles.stepBtnPlus, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="More pain"
            >
              <SymbolView
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                tintColor={C.white}
                size={18}
              />
            </Pressable>
          </View>
        </View>

        {/* Symptoms — 2 columns */}
        <View style={styles.card}>
          <SectionHeader
            icon={
              <SymbolView
                name={{ ios: 'thermometer.medium', android: 'device_thermostat', web: 'device_thermostat' }}
                tintColor={PLUM}
                size={16}
              />
            }
            title="Any of these today? Tap all that apply"
          />
          <View style={styles.symptomGrid}>
            {formSymptoms.map((item) => {
              const on = symptoms.includes(item.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleSymptom(item.id)}
                  style={({ pressed }) => [
                    styles.symptomCell,
                    on && styles.symptomCellOn,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                >
                  <View style={[styles.checkbox, on && styles.checkboxOn]}>
                    {on ? (
                      <SymbolView
                        name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                        tintColor={C.white}
                        size={11}
                      />
                    ) : null}
                  </View>
                  <Text style={[styles.symptomText, on && styles.symptomTextOn]} numberOfLines={2}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.fieldLabel}>Something else? (optional)</Text>
          <RNTextInput
            value={otherSymptom}
            onChangeText={setOtherSymptom}
            placeholder="e.g. back pain, heartburn"
            placeholderTextColor={C.muted}
            style={styles.otherInput}
            accessibilityLabel="Other symptom"
          />
        </View>

        {/* Additional notes */}
        <View style={styles.notesCard}>
          <View style={styles.notesHeader}>
            <SymbolView
              name={{ ios: 'square.and.pencil', android: 'edit', web: 'edit' }}
              tintColor={PLUM}
              size={16}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.notesTitle}>Notes (optional)</Text>
              <Text style={styles.notesSub}>Any other concerns or changes today?</Text>
            </View>
          </View>
          <RNTextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Write a note…"
            placeholderTextColor={C.muted}
            style={styles.notesInput}
            multiline
            textAlignVertical="top"
          />
        </View>

        <View style={styles.card}>
          <SectionHeader
            icon={<HeartPulseIcon size={16} color={PLUM} cutout={C.white} />}
            title="Weight and blood pressure (optional)"
          />
          <Text style={styles.vitalsHint}>Only if you measured them today.</Text>
          <View style={styles.vitalsRow}>
            <View style={styles.vitalCol}>
              <Text style={styles.fieldLabel}>Weight</Text>
              <View style={styles.fieldShell}>
                <SymbolView
                  name={{ ios: 'scalemass', android: 'monitor_weight', web: 'monitor_weight' }}
                  tintColor={PLUM}
                  size={16}
                />
                <RNTextInput
                  value={weight}
                  onChangeText={(t) => setWeight(sanitizeWeightInput(t))}
                  placeholder="e.g. 68.5 kg"
                  placeholderTextColor={C.muted}
                  keyboardType="decimal-pad"
                  style={styles.fieldInput}
                />
              </View>
            </View>
            <View style={styles.vitalCol}>
              <Text style={styles.fieldLabel}>Blood Pressure</Text>
              <View style={styles.bpRow}>
                <View style={[styles.fieldShell, styles.bpField]}>
                  <SymbolView
                    name={{ ios: 'drop.fill', android: 'water_drop', web: 'water_drop' }}
                    tintColor={PLUM}
                    size={14}
                  />
                  <RNTextInput
                    value={systolic}
                    onChangeText={(t) => setSystolic(sanitizeDigits(t))}
                    placeholder="120"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.fieldInput}
                  />
                </View>
                <Text style={styles.bpSlash}>/</Text>
                <View style={[styles.fieldShell, styles.bpField]}>
                  <RNTextInput
                    value={diastolic}
                    onChangeText={(t) => setDiastolic(sanitizeDigits(t))}
                    placeholder="80"
                    placeholderTextColor={C.muted}
                    keyboardType="number-pad"
                    style={styles.fieldInput}
                    accessibilityLabel="Blood pressure, bottom number"
                  />
                </View>
              </View>
            </View>
          </View>
        </View>

        {safetyPreview.level !== 'none' ? (
          <View
            style={[
              styles.alert,
              {
                backgroundColor: safetyPreview.level === 'red' ? '#F9E8E6' : '#FBF3E0',
                borderColor: safetyPreview.level === 'red' ? '#F0C4BE' : '#EBD7A8',
              },
            ]}
            accessibilityRole="alert"
          >
            <Text
              style={[
                styles.alertTitle,
                { color: safetyPreview.level === 'red' ? C.sos : '#B7791F' },
              ]}
            >
              {safetyPreview.title}
            </Text>
            <Text style={styles.alertBody}>{safetyPreview.message}</Text>
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          onPress={() => void save()}
          disabled={loading}
          style={({ pressed }) => [(pressed || loading) && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Save check-in"
        >
          <LinearGradient
            colors={['#6B1248', '#5E0B3C', '#4A0830']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.saveBtn}
          >
            {loading ? (
              <ActivityIndicator color={C.white} />
            ) : (
              <>
                <Text style={styles.saveText}>Save check-in</Text>
                <SymbolView
                  name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
                  tintColor={C.white}
                  size={18}
                />
              </>
            )}
          </LinearGradient>
        </Pressable>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function SectionHeader({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <View style={styles.sectionHeader}>
      {icon}
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: BG },
  screen: {
    backgroundColor: BG,
    paddingHorizontal: PAGE_PAD,
    paddingTop: 2,
    paddingBottom: 36,
    gap: 8,
  },
  flex: { flex: 1 },
  form: { gap: 8 },
  pressed: { opacity: 0.92 },

  heroBlock: {
    position: 'relative',
    marginTop: 2,
    marginBottom: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingRight: 100,
    marginBottom: 6,
    minHeight: 70,
  },
  titleCopy: { flex: 1, gap: 4 },
  title: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '800',
    color: TITLE,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 19,
    color: '#6E6E7C',
  },
  heroPhoto: {
    position: 'absolute',
    right: -4,
    top: 0,
    width: 96,
    height: 96,
    borderRadius: 48,
    zIndex: 4,
  },

  statusBar: {
    backgroundColor: PLUM,
    borderRadius: 18,
    paddingVertical: 11,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
  },
  statusCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
  },
  statusDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.28)',
    marginVertical: 2,
  },
  statusCopy: { flex: 1, gap: 2 },
  statusLabel: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '700',
  },
  statusValue: {
    color: C.white,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
  },

  card: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(91,27,65,0.06)',
    shadowColor: '#8B5A6B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '700',
    color: TITLE,
  },

  moodRow: {
    flexDirection: 'row',
    gap: 6,
  },
  moodChip: {
    flex: 1,
    paddingHorizontal: 2,
    minHeight: 74,
    borderRadius: 14,
    backgroundColor: '#F8EEF2',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderWidth: 0,
    position: 'relative',
  },
  moodChipOn: {
    backgroundColor: PLUM,
  },
  moodLabel: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
    color: '#3D2A34',
  },
  moodLabelOn: { color: C.white },
  moodCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  energyChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#F8EEF2',
    justifyContent: 'center',
  },
  energyChipOn: { backgroundColor: PLUM },
  energyText: { fontSize: 14, fontWeight: '700', color: '#3D2A34' },
  energyTextOn: { color: C.white },
  painHint: {
    fontSize: 13,
    lineHeight: 18,
    color: C.muted,
    marginTop: -4,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8DFE5',
    backgroundColor: '#FFFBFC',
    paddingHorizontal: 6,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3E4EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnPlus: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PLUM,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    color: C.ink,
    textAlign: 'center',
  },
  stepUnit: { fontSize: 14, fontWeight: '600', color: C.muted },

  symptomGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 6,
  },
  symptomCell: {
    width: '48%',
    minHeight: 44,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8DFE5',
    backgroundColor: '#FFFBFC',
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  symptomCellOn: {
    borderColor: C.purple,
    backgroundColor: C.purpleSoft,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#C9B6C4',
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: PLUM,
    borderColor: PLUM,
  },

  notesCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(91,27,65,0.06)',
    shadowColor: '#8B5A6B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  notesTitle: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '700',
    color: PLUM,
  },
  notesSub: {
    fontSize: 12,
    lineHeight: 16,
    color: C.muted,
    marginTop: 2,
  },
  notesInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DFE5',
    backgroundColor: '#FFFBFC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: C.ink,
  },
  symptomText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '600',
    color: C.ink,
  },
  symptomTextOn: { color: C.purple },
  otherInput: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DFE5',
    backgroundColor: '#FFFBFC',
    paddingHorizontal: 12,
    fontSize: 15,
    color: C.ink,
  },

  vitalsHint: {
    fontSize: 13,
    lineHeight: 18,
    color: C.muted,
    marginTop: -6,
  },
  vitalsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  vitalCol: { flex: 1, gap: 6 },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: C.ink,
  },
  fieldShell: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DFE5',
    backgroundColor: '#FFFBFC',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fieldInput: {
    flex: 1,
    fontSize: 14,
    color: C.ink,
    paddingVertical: 10,
  },
  bpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bpField: { flex: 1 },
  bpSlash: {
    fontSize: 16,
    fontWeight: '700',
    color: C.muted,
  },

  alert: {
    borderRadius: 14,
    padding: 12,
    gap: 4,
    borderWidth: 1,
  },
  alertTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  alertBody: {
    fontSize: 13,
    lineHeight: 18,
    color: C.ink,
  },
  error: {
    fontSize: 13,
    lineHeight: 18,
    color: C.sos,
    fontWeight: '600',
  },
  saveBtn: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
    flexDirection: 'row',
    paddingHorizontal: 18,
    marginTop: 4,
  },
  saveText: {
    color: C.white,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '800',
  },
  secondaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.purpleBorder,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    color: C.purple,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '700',
  },
  sosBtn: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: C.sos,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultCard: {
    borderRadius: 20,
    padding: 20,
    gap: 10,
    marginTop: 24,
  },
  resultIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    color: C.ink,
  },
  resultBody: {
    fontSize: 15,
    lineHeight: 22,
    color: C.muted,
  },
});
