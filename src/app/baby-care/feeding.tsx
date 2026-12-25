import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { format, isToday, parseISO } from 'date-fns';

import { appAlert, Text } from '@/components/ui';
import { AppleIcon } from '@/components/babyCare/BabyCareIcons';
import {
  BabyCareScreen,
  Banner,
  BCard,
  ChoiceChips,
  EduNote,
  FieldLabel,
  MeasureInput,
  NeedsBabyCard,
  PrimaryButton,
  SubScreenHero,
  TipCard,
} from '@/components/babyCare/parts';
import { BC, s } from '@/components/babyCare/theme';
import { FEED_KIND_LABEL, feedingStageForAge } from '@/content/babyFeeding';
import { addFeedLog, deleteFeedLog, listFeedLogs } from '@/features/babyCare/api';
import { useBaby } from '@/features/babyCare/useBaby';
import type { BabyFeedKind, BabyFeedLog, BabyFeedSide, Pregnancy } from '@/types/database';

const heroImg = require('../../../assets/images/baby-care/baby-feeding-hero.jpg');

type Mode = 'breast' | 'formula' | 'solids' | 'nutrition';

const MODES: { key: Mode; label: string; ios: SFSymbol; android: AndroidSymbol }[] = [
  { key: 'breast', label: 'Breastfeeding', ios: 'drop', android: 'water_drop' },
  { key: 'formula', label: 'Formula', ios: 'cup.and.saucer', android: 'local_drink' },
  { key: 'solids', label: 'Solids', ios: 'fork.knife', android: 'restaurant' },
  { key: 'nutrition', label: 'Nutrition', ios: 'leaf', android: 'nutrition' },
];

export default function FeedingScreen() {
  const [logs, setLogs] = useState<BabyFeedLog[]>([]);
  const loadLogs = useCallback(async (b: Pregnancy) => setLogs(await listFeedLogs(b.id)), []);
  const { userId, baby, ageMonths, loading, error, setError, reload } = useBaby(loadLogs);

  const [mode, setMode] = useState<Mode>('breast');
  const [showAll, setShowAll] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [kind, setKind] = useState<BabyFeedKind>('breast');
  const [side, setSide] = useState<BabyFeedSide>('both');
  const [duration, setDuration] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && ageMonths != null && ageMonths >= 6) setMode('solids');
  }, [ageMonths, loading]);

  const stage = feedingStageForAge(ageMonths ?? 0);

  const openLog = () => {
    setKind(mode === 'formula' ? 'formula' : mode === 'solids' ? 'solids' : 'breast');
    setSide('both');
    setDuration('');
    setAmount('');
    setNotes('');
    setFormError(null);
    setSheetOpen(true);
  };

  const save = async () => {
    if (!userId || !baby) return;
    const mins = duration.trim() ? Number(duration) : null;
    const ml = amount.trim() ? Number(amount) : null;
    if (mins != null && (!Number.isInteger(mins) || mins < 1 || mins > 180)) {
      setFormError('Enter minutes between 1 and 180, or leave empty.');
      return;
    }
    if (ml != null && (!Number.isInteger(ml) || ml < 1 || ml > 500)) {
      setFormError('Enter an amount in ml between 1 and 500, or leave empty.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await addFeedLog({
        userId,
        pregnancyId: baby.id,
        kind,
        side: kind === 'breast' ? side : null,
        durationMin: kind === 'breast' ? mins : null,
        amountMl: kind === 'expressed' || kind === 'formula' ? ml : null,
        notes: notes.trim() || null,
      });
      setSheetOpen(false);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not save the feed.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (log: BabyFeedLog) =>
    appAlert('Delete this feed?', format(parseISO(log.fed_at), 'd MMM, h:mm a'), [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void deleteFeedLog(log.id)
            .then(reload)
            .catch((e) => setError(e instanceof Error ? e.message : 'Could not delete.')),
      },
    ]);

  const modeLogs = logs.filter((l) =>
    mode === 'breast'
      ? l.kind === 'breast' || l.kind === 'expressed'
      : mode === 'formula'
        ? l.kind === 'formula'
        : l.kind === 'solids'
  );
  const todayLogs = modeLogs.filter((l) => isToday(parseISO(l.fed_at)));
  const totalMins = todayLogs.reduce((acc, l) => acc + (l.duration_min ?? 0), 0);
  const totalMl = todayLogs.reduce((acc, l) => acc + (l.amount_ml ?? 0), 0);
  const midStat =
    mode === 'breast'
      ? { label: 'Total Time', value: totalMins ? `${Math.floor(totalMins / 60)}h ${totalMins % 60}m` : '—' }
      : mode === 'formula'
        ? { label: 'Total ml', value: totalMl ? `${totalMl} ml` : '—' }
        : { label: 'Stage', value: stage.label };
  const lastFeed = modeLogs[0] ? format(parseISO(modeLogs[0].fed_at), 'h:mm a') : '—';
  const trackerTitle =
    mode === 'breast' ? 'Breastfeeding Tracker' : mode === 'formula' ? 'Formula Tracker' : 'Solids Tracker';
  const shownLogs = showAll ? modeLogs : modeLogs.slice(0, 4);

  return (
    <BabyCareScreen>
      <SubScreenHero
        title={'Feeding &\nNutrition'}
        subtitle="Track feeding, nutrition and introduce solid foods at the right time."
        image={heroImg}
      />

      <View style={styles.modeRow}>
        {MODES.map((m) => {
          const on = m.key === mode;
          return (
            <Pressable
              key={m.key}
              onPress={() => setMode(m.key)}
              style={({ pressed }) => [styles.modeTile, on && styles.modeTileOn, pressed && styles.pressed]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              {m.key === 'nutrition' ? (
                <AppleIcon size={s(24)} color={on ? BC.card : BC.plum} />
              ) : (
                <SymbolView
                  name={{ ios: m.ios, android: m.android, web: m.android }}
                  tintColor={on ? BC.card : BC.plum}
                  size={s(22)}
                />
              )}
              <Text style={[styles.modeLabel, on && styles.modeLabelOn]} numberOfLines={1} adjustsFontSizeToFit>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator color={BC.plum} style={styles.loader} />
      ) : mode === 'nutrition' ? (
        <>
          <BCard>
            <Text style={styles.cardTitle}>Stage: {stage.label}</Text>
            <Text style={styles.headline}>{stage.headline}</Text>
            {stage.keyPoints.map((p) => (
              <Bullet key={p} text={p} />
            ))}
          </BCard>
          {stage.foodIdeas.length ? (
            <BCard>
              <Text style={styles.cardTitle}>Food ideas</Text>
              {stage.foodIdeas.map((f) => (
                <Bullet key={f} text={f} />
              ))}
            </BCard>
          ) : null}
          <BCard style={styles.avoidCard}>
            <Text style={[styles.cardTitle, { color: BC.danger }]}>Avoid</Text>
            {stage.avoid.map((a) => (
              <Bullet key={a} text={a} color={BC.danger} />
            ))}
          </BCard>
          <EduNote />
        </>
      ) : !baby ? (
        <NeedsBabyCard feature="the feed tracker" />
      ) : (
        <>
          <BCard>
            <View style={styles.trackerHead}>
              <Text style={styles.cardTitle}>{trackerTitle}</Text>
              <Pressable
                onPress={openLog}
                style={({ pressed }) => [styles.plusBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Log feed"
              >
                <SymbolView
                  name={{ ios: 'plus', android: 'add', web: 'add' }}
                  tintColor={BC.card}
                  size={s(16)}
                  weight="bold"
                />
              </Pressable>
            </View>

            <Text style={styles.todayLabel}>Today</Text>
            <View style={styles.statRow}>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Total Feeds</Text>
                <Text style={styles.statValue}>{todayLogs.length}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>{midStat.label}</Text>
                <Text style={styles.statValue}>{midStat.value}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Last Feed</Text>
                <Text style={styles.statValue}>{lastFeed}</Text>
              </View>
            </View>

            <View style={styles.histHead}>
              <Text style={styles.histTitle}>Feeding History</Text>
              {modeLogs.length > 4 ? (
                <Pressable onPress={() => setShowAll((v) => !v)} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.viewAll}>{showAll ? 'Show less' : 'View All ›'}</Text>
                </Pressable>
              ) : null}
            </View>

            {shownLogs.length === 0 ? (
              <Text style={styles.empty}>No feeds logged yet. Tap + to add one.</Text>
            ) : (
              shownLogs.map((log, idx) => (
                <Pressable
                  key={log.id}
                  onPress={() => confirmDelete(log)}
                  style={[styles.histRow, idx > 0 && styles.rowDivider]}
                  accessibilityRole="button"
                >
                  <View style={styles.histIcon}>
                    <SymbolView
                      name={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
                      tintColor={BC.plum}
                      size={s(15)}
                    />
                  </View>
                  <Text style={styles.histText}>
                    {format(parseISO(log.fed_at), 'h:mm a')}
                    {log.duration_min ? `  –  ${log.duration_min} min` : ''}
                    {log.amount_ml ? `  –  ${log.amount_ml} ml` : ''}
                    {log.side ? ` (${log.side[0].toUpperCase()}${log.side.slice(1)})` : ''}
                    {log.notes ? ` · ${log.notes}` : ''}
                  </Text>
                  <SymbolView
                    name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                    tintColor={BC.muted}
                    size={s(13)}
                  />
                </Pressable>
              ))
            )}
          </BCard>

          {error ? <Banner tone="danger" message={error} /> : null}

          <TipCard
            icon={
              <SymbolView
                name={{ ios: 'lightbulb', android: 'lightbulb', web: 'lightbulb' }}
                tintColor={BC.gold}
                size={s(28)}
              />
            }
            title="Feeding Tip"
            body={stage.howOften}
          />
          <EduNote />
        </>
      )}

      <Modal transparent animationType="slide" visible={sheetOpen} onRequestClose={() => setSheetOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetOpen(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Log a Feed</Text>
            <FieldLabel>Type</FieldLabel>
            <ChoiceChips<BabyFeedKind>
              wrap
              value={kind}
              onChange={setKind}
              options={(Object.keys(FEED_KIND_LABEL) as BabyFeedKind[]).map((k) => ({
                value: k,
                label: FEED_KIND_LABEL[k],
              }))}
            />
            {kind === 'breast' ? (
              <>
                <FieldLabel>Side</FieldLabel>
                <ChoiceChips<BabyFeedSide>
                  value={side}
                  onChange={setSide}
                  options={[
                    { value: 'left', label: 'Left' },
                    { value: 'right', label: 'Right' },
                    { value: 'both', label: 'Both' },
                  ]}
                />
                <FieldLabel>Minutes (optional)</FieldLabel>
                <MeasureInput
                  value={duration}
                  onChangeText={setDuration}
                  placeholder="e.g. 20"
                  keyboardType="number-pad"
                  accessibilityLabel="Duration in minutes"
                />
              </>
            ) : kind === 'solids' ? null : (
              <>
                <FieldLabel>Amount in ml (optional)</FieldLabel>
                <MeasureInput
                  value={amount}
                  onChangeText={setAmount}
                  placeholder="e.g. 90"
                  keyboardType="number-pad"
                  accessibilityLabel="Amount in ml"
                />
              </>
            )}
            <FieldLabel>{kind === 'solids' ? 'What did baby eat?' : 'Notes (optional)'}</FieldLabel>
            <MeasureInput
              value={notes}
              onChangeText={setNotes}
              placeholder={kind === 'solids' ? 'e.g. mashed sweet potato' : 'Anything to remember'}
              keyboardType="default"
              accessibilityLabel="Notes"
            />
            {formError ? <Banner tone="danger" message={formError} /> : null}
            <PrimaryButton title="Save Feed" icon="none" loading={saving} onPress={() => void save()} />
          </View>
        </KeyboardAvoidingView>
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
  loader: { marginTop: s(40) },
  pressed: { opacity: 0.85 },

  modeRow: { flexDirection: 'row', gap: s(8) },
  modeTile: {
    flex: 1,
    height: s(74),
    borderRadius: s(16),
    backgroundColor: '#F5E9E6',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(6),
    paddingHorizontal: s(4),
  },
  modeTileOn: { backgroundColor: BC.plum },
  modeLabel: { color: BC.ink, fontSize: s(12), fontWeight: '700' },
  modeLabelOn: { color: BC.card },

  trackerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: BC.plumDeep, fontSize: s(18), fontWeight: '800' },
  plusBtn: {
    width: s(32),
    height: s(32),
    borderRadius: s(16),
    backgroundColor: BC.plum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayLabel: { color: BC.ink, fontSize: s(14), fontWeight: '700' },
  statRow: { flexDirection: 'row', gap: s(8) },
  stat: {
    flex: 1,
    backgroundColor: '#FAF2EE',
    borderRadius: s(14),
    paddingVertical: s(10),
    paddingHorizontal: s(6),
    alignItems: 'center',
    gap: s(3),
  },
  statLabel: { color: BC.muted, fontSize: s(11.5), fontWeight: '600' },
  statValue: { color: BC.ink, fontSize: s(15.5), fontWeight: '800' },

  histHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: s(4) },
  histTitle: { color: BC.plumDeep, fontSize: s(16), fontWeight: '800' },
  viewAll: { color: BC.plum, fontSize: s(13), fontWeight: '700' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: s(12), paddingVertical: s(10) },
  histIcon: {
    width: s(30),
    height: s(30),
    borderRadius: s(15),
    backgroundColor: BC.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: BC.border },
  histText: { flex: 1, color: BC.ink, fontSize: s(14), fontWeight: '600' },
  empty: { color: BC.muted, fontSize: s(13.5), paddingVertical: s(6) },

  headline: { color: BC.ink, fontSize: s(15), lineHeight: s(21), fontWeight: '600' },
  avoidCard: { backgroundColor: '#FFF8F7', borderColor: '#F6D9D5' },
  bulletRow: { flexDirection: 'row', gap: s(10), alignItems: 'flex-start' },
  bullet: { width: s(7), height: s(7), borderRadius: s(4), marginTop: s(7) },
  bulletText: { flex: 1, color: BC.ink, fontSize: s(14.5), lineHeight: s(21) },

  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,16,42,0.35)' },
  sheet: {
    backgroundColor: BC.card,
    borderTopLeftRadius: s(24),
    borderTopRightRadius: s(24),
    padding: s(20),
    paddingBottom: s(34),
    gap: s(12),
  },
  sheetTitle: { color: BC.plumDeep, fontSize: s(20), fontWeight: '800' },
});
