import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { format, parseISO } from 'date-fns';

import { appAlert, Text } from '@/components/ui';
import { ShieldPlusIcon } from '@/components/babyCare/BabyCareIcons';
import {
  BabyCareScreen,
  Banner,
  BCard,
  ChoiceChips,
  EduNote,
  FieldLabel,
  MeasureInput,
  PrimaryButton,
  SectionTitle,
  SubScreenHero,
  TipCard,
} from '@/components/babyCare/parts';
import { BC, s } from '@/components/babyCare/theme';
import {
  assessIllness,
  DANGER_SIGNS,
  ILLNESS_GUIDES,
  SYMPTOM_OPTIONS,
  type IllnessAssessment,
  type IllnessGuide,
} from '@/content/babyIllness';
import { addIllnessLog, deleteIllnessLog, listIllnessLogs } from '@/features/babyCare/api';
import { useBaby } from '@/features/babyCare/useBaby';
import { parseMeasurement } from '@/lib/babyCare/tracking';
import type { BabyIllnessLog, Pregnancy } from '@/types/database';

const heroImg = require('../../../assets/images/baby-care/baby-illness-hero.jpg');

const SYMPTOM_LABEL = Object.fromEntries(SYMPTOM_OPTIONS.map((o) => [o.id, o.label]));
const TONE = { urgent: 'danger', see_clinic: 'warn', monitor: 'info' } as const;

const GRID_CONDITIONS: { id: string; label: string; ios: SFSymbol; android: AndroidSymbol }[] = [
  { id: 'fever', label: 'Fever', ios: 'thermometer.medium', android: 'device_thermostat' },
  { id: 'cough', label: 'Cough & Cold', ios: 'lungs', android: 'pulmonology' },
  { id: 'diarrhoea', label: 'Diarrhoea', ios: 'drop.triangle', android: 'water_drop' },
  { id: 'vomiting', label: 'Vomiting', ios: 'waveform.path.ecg', android: 'sick' },
  { id: 'skin', label: 'Rash', ios: 'sparkles', android: 'grain' },
  { id: 'teething', label: 'Teething', ios: 'mouth', android: 'dentistry' },
];

export default function IllnessCareScreen() {
  const router = useRouter();
  const [logs, setLogs] = useState<BabyIllnessLog[]>([]);
  const loadLogs = useCallback(async (b: Pregnancy) => setLogs(await listIllnessLogs(b.id)), []);
  const { userId, baby, ageMonths, loading, error, setError, reload } = useBaby(loadLogs);

  const [logOpen, setLogOpen] = useState(false);
  const [dangerOpen, setDangerOpen] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const [guide, setGuide] = useState<IllnessGuide | null>(null);
  const [temp, setTemp] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<IllnessAssessment | null>(null);

  const toggleSymptom = (id: string) =>
    setSymptoms((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const save = async () => {
    if (!userId || !baby) return;
    const t = parseMeasurement(temp, 30, 45);
    if (t === undefined) {
      setFormError('Enter the temperature in °C, e.g. 37.8, or leave it empty.');
      return;
    }
    if (t == null && symptoms.length === 0) {
      setFormError('Add a temperature or choose at least one symptom.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await addIllnessLog({
        userId,
        pregnancyId: baby.id,
        temperatureC: t,
        symptoms,
        notes: notes.trim() || null,
      });
      setResult(assessIllness({ ageMonths: ageMonths ?? 0, temperatureC: t, symptoms }));
      setTemp('');
      setSymptoms([]);
      setNotes('');
      setLogOpen(false);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (log: BabyIllnessLog) =>
    appAlert('Delete this entry?', format(parseISO(log.logged_at), 'd MMM, h:mm a'), [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void deleteIllnessLog(log.id)
            .then(reload)
            .catch((e) => setError(e instanceof Error ? e.message : 'Could not delete.')),
      },
    ]);

  return (
    <BabyCareScreen>
      <SubScreenHero
        title="Illness & Care"
        subtitle="Manage common illnesses, track symptoms and get guidance on when to see a doctor."
        image={heroImg}
      />

      <Pressable
        onPress={() => {
          if (!baby) {
            appAlert('Add your baby first', 'Record your baby’s birth in Baby Care to log symptoms.');
            return;
          }
          setFormError(null);
          setLogOpen(true);
        }}
        style={({ pressed }) => [pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <BCard style={styles.recordCard}>
          <View style={styles.recordIcon}>
            <SymbolView
              name={{ ios: 'thermometer.medium', android: 'device_thermostat', web: 'device_thermostat' }}
              tintColor={BC.plum}
              size={s(24)}
            />
          </View>
          <View style={styles.flex}>
            <Text style={styles.recordTitle}>Record Illness</Text>
            <Text style={styles.recordSub}>Log symptoms, temperature and treatment.</Text>
          </View>
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            tintColor={BC.muted}
            size={s(15)}
          />
        </BCard>
      </Pressable>

      {result ? (
        <>
          <Banner tone={TONE[result.level]} title={result.title} message={result.message} />
          {result.level === 'urgent' ? (
            <PrimaryButton title="Get Emergency Help" icon="none" onPress={() => router.push('/sos')} />
          ) : null}
        </>
      ) : null}

      <SectionTitle title="Common Conditions" action={{ label: 'View All ›', onPress: () => setAllOpen(true) }} />
      <View style={styles.grid}>
        {GRID_CONDITIONS.map((c) => {
          const found = ILLNESS_GUIDES.find((g) => g.id === c.id);
          return (
            <Pressable
              key={c.id}
              onPress={() => found && setGuide(found)}
              style={({ pressed }) => [styles.condTile, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <SymbolView
                name={{ ios: c.ios, android: c.android, web: c.android }}
                tintColor={BC.plum}
                size={s(28)}
              />
              <Text style={styles.condLabel} numberOfLines={1} adjustsFontSizeToFit>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TipCard
        icon={<ShieldPlusIcon size={s(30)} color={BC.gold} />}
        title="When to See a Doctor"
        body="Get urgent care if your baby has a high fever, is not feeding well, has difficulty breathing or seems very weak."
        right={
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            tintColor={BC.muted}
            size={s(15)}
          />
        }
        onPress={() => setDangerOpen(true)}
      />

      {loading ? <ActivityIndicator color={BC.plum} /> : null}
      {error ? <Banner tone="danger" message={error} /> : null}

      {logs.length ? (
        <>
          <SectionTitle title="Recent entries" />
          {logs.slice(0, 6).map((log) => (
            <View key={log.id} style={styles.logRow}>
              <View style={styles.flex}>
                <Text style={styles.logTitle}>
                  {[
                    log.temperature_c != null ? `${Number(log.temperature_c)}°C` : null,
                    ...log.symptoms.map((x) => SYMPTOM_LABEL[x] ?? x),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Text style={styles.logSub}>
                  {format(parseISO(log.logged_at), 'EEE d MMM, h:mm a')}
                  {log.notes ? ` · ${log.notes}` : ''}
                </Text>
              </View>
              <Pressable onPress={() => confirmDelete(log)} hitSlop={10} accessibilityLabel="Delete entry">
                <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} tintColor={BC.muted} size={s(18)} />
              </Pressable>
            </View>
          ))}
        </>
      ) : null}

      <EduNote>
        Not a diagnosis. Based on World Health Organization childhood illness guidance.
      </EduNote>

      {/* Log illness sheet */}
      <Modal transparent animationType="slide" visible={logOpen} onRequestClose={() => setLogOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setLogOpen(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Record Illness</Text>
            <FieldLabel>Temperature °C (optional)</FieldLabel>
            <MeasureInput
              value={temp}
              onChangeText={setTemp}
              placeholder="e.g. 37.8"
              accessibilityLabel="Temperature in degrees Celsius"
            />
            <FieldLabel>Symptoms</FieldLabel>
            <ChoiceChips
              wrap
              value={symptoms}
              onChange={toggleSymptom}
              options={SYMPTOM_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
            />
            <FieldLabel>Notes (optional)</FieldLabel>
            <MeasureInput
              value={notes}
              onChangeText={setNotes}
              placeholder="e.g. started last night, gave ORS"
              keyboardType="default"
              accessibilityLabel="Notes"
            />
            {formError ? <Banner tone="danger" message={formError} /> : null}
            <PrimaryButton title="Check & Save" icon="none" loading={saving} onPress={() => void save()} />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Condition guide sheet */}
      <Modal transparent animationType="slide" visible={guide != null} onRequestClose={() => setGuide(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setGuide(null)} />
          {guide ? (
            <View style={styles.sheet}>
              <Text style={styles.sheetTitle}>{guide.title}</Text>
              <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
                <Text style={styles.guideSub}>Care at home</Text>
                {guide.homeCare.map((t) => (
                  <Bullet key={t} text={t} />
                ))}
                <Text style={[styles.guideSub, { color: BC.danger, marginTop: s(12) }]}>Go to a clinic now if</Text>
                {guide.goNow.map((t) => (
                  <Bullet key={t} text={t} color={BC.danger} />
                ))}
              </ScrollView>
              <PrimaryButton title="Close" icon="none" variant="outline" onPress={() => setGuide(null)} />
            </View>
          ) : null}
        </View>
      </Modal>

      {/* All conditions sheet */}
      <Modal transparent animationType="slide" visible={allOpen} onRequestClose={() => setAllOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAllOpen(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>All Conditions</Text>
            <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
              {ILLNESS_GUIDES.map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => {
                    setAllOpen(false);
                    setGuide(g);
                  }}
                  style={({ pressed }) => [styles.allRow, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.allText}>{g.title}</Text>
                  <SymbolView
                    name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                    tintColor={BC.muted}
                    size={s(14)}
                  />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Danger signs sheet */}
      <Modal transparent animationType="slide" visible={dangerOpen} onRequestClose={() => setDangerOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDangerOpen(false)} />
          <View style={styles.sheet}>
            <Text style={[styles.sheetTitle, { color: BC.danger }]}>Go to a hospital now if:</Text>
            <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
              {DANGER_SIGNS.map((sign) => (
                <Bullet key={sign} text={sign} color={BC.danger} />
              ))}
            </ScrollView>
            <View style={styles.dangerActions}>
              <Pressable
                onPress={() => {
                  setDangerOpen(false);
                  router.push('/sos');
                }}
                style={({ pressed }) => [styles.sosBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.sosText}>Emergency SOS</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setDangerOpen(false);
                  router.push('/hospital');
                }}
                style={({ pressed }) => [styles.hospBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.hospText}>Find a hospital</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </BabyCareScreen>
  );
}

function Bullet({ text, color = BC.gold }: { text: string; color?: string }) {
  return (
    <View style={styles.bulletRow}>
      <View style={[styles.bullet, { backgroundColor: color }]} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },

  recordCard: { flexDirection: 'row', alignItems: 'center', gap: s(14) },
  recordIcon: {
    width: s(48),
    height: s(48),
    borderRadius: s(14),
    backgroundColor: BC.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordTitle: { color: BC.plumDeep, fontSize: s(17), fontWeight: '800' },
  recordSub: { color: BC.muted, fontSize: s(13.5), marginTop: s(2) },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: s(10) },
  condTile: {
    width: '31%',
    flexGrow: 1,
    height: s(104),
    borderRadius: s(16),
    backgroundColor: '#FAF0EC',
    borderWidth: 1,
    borderColor: BC.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(10),
    paddingHorizontal: s(6),
  },
  condLabel: { color: BC.ink, fontSize: s(13.5), fontWeight: '700' },

  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    backgroundColor: BC.card,
    borderRadius: s(14),
    borderWidth: 1,
    borderColor: BC.border,
    padding: s(14),
  },
  logTitle: { color: BC.ink, fontSize: s(15), fontWeight: '700' },
  logSub: { color: BC.muted, fontSize: s(13), marginTop: s(2) },

  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,16,42,0.35)' },
  sheet: {
    backgroundColor: BC.card,
    borderTopLeftRadius: s(24),
    borderTopRightRadius: s(24),
    padding: s(20),
    paddingBottom: s(34),
    gap: s(12),
    maxHeight: '85%',
  },
  sheetTitle: { color: BC.plumDeep, fontSize: s(20), fontWeight: '800' },
  sheetScroll: { maxHeight: s(340) },
  guideSub: { color: BC.plum, fontSize: s(15), fontWeight: '800', marginBottom: s(6) },
  bulletRow: { flexDirection: 'row', gap: s(10), alignItems: 'flex-start', marginBottom: s(8) },
  bullet: { width: s(7), height: s(7), borderRadius: s(4), marginTop: s(7) },
  bulletText: { flex: 1, color: BC.ink, fontSize: s(14.5), lineHeight: s(21) },

  allRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: s(14),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BC.border,
  },
  allText: { color: BC.ink, fontSize: s(15.5), fontWeight: '700' },
  dangerActions: { flexDirection: 'row', gap: s(10), marginTop: s(4) },
  sosBtn: {
    flex: 1,
    height: s(48),
    borderRadius: s(14),
    backgroundColor: BC.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosText: { color: BC.card, fontSize: s(15), fontWeight: '800' },
  hospBtn: {
    flex: 1,
    height: s(48),
    borderRadius: s(14),
    borderWidth: 1.5,
    borderColor: BC.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hospText: { color: BC.danger, fontSize: s(15), fontWeight: '700' },
});
