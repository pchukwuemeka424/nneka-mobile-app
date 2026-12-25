import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';

import { appAlert, AppHeader, Screen, Text } from '@/components/ui';
import { home as C } from '@/constants/homeDesign';
import { loadCycleState, syncReminders } from '@/features/cycle/sync';
import {
  deleteEmergencyContact,
  getEmergencyProfile,
  listEmergencyContacts,
  updateEmergencyContact,
  upsertEmergencyContact,
  upsertEmergencyProfile,
} from '@/features/emergency/api';
import { getHospital } from '@/features/hospital/api';
import {
  getNotificationPreferences,
  upsertNotificationPreferences,
} from '@/features/messaging/api';
import { isValidNigeriaPhone, normalizeNigeriaPhone } from '@/lib/auth/phone';
import { loadFeedbackEnabled, setFeedbackEnabled } from '@/lib/feedback';
import { LANGUAGE_LABELS, type AppLanguage } from '@/lib/i18n/messages';
import { syncAllReminders } from '@/lib/notifications/reminders/sync';
import { formatPregnancyWeekDay } from '@/lib/pregnancy/calculations';
import { cancelCycleReminders } from '@/lib/notifications/scheduler';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';
import type { EmergencyContact, NotificationPreferences } from '@/types/database';

const LANGS = Object.keys(LANGUAGE_LABELS) as AppLanguage[];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
const RELATIONSHIPS = ['Husband', 'Partner', 'Mother', 'Sister', 'Brother', 'Friend', 'Other'] as const;

type SectionKey = 'language' | 'reminders' | 'medical' | 'contacts';

type ReminderToggleKey =
  | 'weekly_updates'
  | 'daily_pregnancy_updates'
  | 'warm_messages'
  | 'pregnancy_timeline_reminders'
  | 'kick_reminders'
  | 'labour_prep_reminders'
  | 'appointment_reminders'
  | 'anc_reminders'
  | 'checkin_reminders'
  | 'birth_prep_reminders'
  | 'baby_care_reminders'
  | 'baby_weekly_updates'
  | 'omugwo_reminders'
  | 'postpartum_mood_reminders'
  | 'cycle_reminders';

const REMINDER_TOGGLES: { key: ReminderToggleKey; label: string }[] = [
  { key: 'daily_pregnancy_updates', label: 'Daily what to expect' },
  { key: 'weekly_updates', label: 'Weekly pregnancy updates' },
  { key: 'warm_messages', label: 'Warm encouragement messages' },
  { key: 'pregnancy_timeline_reminders', label: 'Pregnancy timeline milestones' },
  { key: 'kick_reminders', label: 'Kick count reminder' },
  { key: 'labour_prep_reminders', label: 'Labour and contraction tips' },
  { key: 'appointment_reminders', label: 'Appointment reminders' },
  { key: 'anc_reminders', label: 'Antenatal visit prep' },
  { key: 'checkin_reminders', label: 'Daily check-in' },
  { key: 'birth_prep_reminders', label: 'Birth-prep checklist' },
  { key: 'baby_care_reminders', label: 'Baby vaccine and clinic visit reminders' },
  { key: 'baby_weekly_updates', label: 'Baby week-by-week updates' },
  { key: 'omugwo_reminders', label: 'Omugwo daily plan' },
  { key: 'postpartum_mood_reminders', label: 'Postpartum mood check' },
  { key: 'cycle_reminders', label: 'Cycle Intelligence reminders' },
];

const TOGGLE_INPUT: Record<
  ReminderToggleKey,
  keyof Omit<Parameters<typeof upsertNotificationPreferences>[0], 'userId'>
> = {
  weekly_updates: 'weeklyUpdates',
  daily_pregnancy_updates: 'dailyPregnancyUpdates',
  warm_messages: 'warmMessages',
  pregnancy_timeline_reminders: 'pregnancyTimelineReminders',
  kick_reminders: 'kickReminders',
  labour_prep_reminders: 'labourPrepReminders',
  appointment_reminders: 'appointmentReminders',
  anc_reminders: 'ancReminders',
  checkin_reminders: 'checkinReminders',
  birth_prep_reminders: 'birthPrepReminders',
  baby_care_reminders: 'babyCareReminders',
  baby_weekly_updates: 'babyWeeklyUpdates',
  omugwo_reminders: 'omugwoReminders',
  postpartum_mood_reminders: 'postpartumMoodReminders',
  cycle_reminders: 'cycleReminders',
};

const ALL_REMINDERS_ON = Object.fromEntries(
  REMINDER_TOGGLES.map((t) => [t.key, true])
) as Record<ReminderToggleKey, boolean>;
type SectionStatus = { kind: 'saving' | 'saved' | 'error'; text?: string };

export default function ProfileTab() {
  const router = useRouter();
  const signOut = useAuthStore((s) => s.signOut);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const pregnancy = usePregnancyStore((s) => s.pregnancy);
  const snapshot = usePregnancyStore((s) => s.snapshot);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<Partial<Record<SectionKey, SectionStatus>>>({});

  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [reminders, setReminders] = useState(ALL_REMINDERS_ON);
  const [feedbackOn, setFeedbackOn] = useState(true);

  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [emergencyNotes, setEmergencyNotes] = useState('');
  const [hospitalName, setHospitalName] = useState<string | null>(null);

  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('');

  const firstName = profile?.full_name?.split(' ')[0] || 'Mama';
  const weekLine = snapshot
    ? formatPregnancyWeekDay(
        snapshot.gestationalAgeWeeks,
        snapshot.gestationalAgeWeekRemainderDays
      )
    : pregnancy
      ? 'Pregnancy in progress'
      : 'No active pregnancy';

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoadError(null);
    void loadFeedbackEnabled().then(setFeedbackOn);
    try {
      const [c, p, ep] = await Promise.all([
        listEmergencyContacts(user.id),
        getNotificationPreferences(user.id),
        getEmergencyProfile(user.id),
      ]);
      setContacts(c);
      setPrefs(p);
      if (p) {
        setLanguage((p.preferred_language as AppLanguage) || 'en');
        setReminders(
          Object.fromEntries(
            REMINDER_TOGGLES.map((t) => [t.key, p[t.key] ?? true])
          ) as Record<ReminderToggleKey, boolean>
        );
      }
      setBloodGroup(ep?.blood_group ?? '');
      setAllergies(ep?.allergies ?? '');
      setEmergencyNotes(ep?.notes ?? '');
      if (ep?.hospital_id) {
        const hospital = await getHospital(ep.hospital_id);
        setHospitalName(hospital?.name ?? null);
      } else {
        setHospitalName(null);
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const markStatus = (key: SectionKey, next: SectionStatus | null) => {
    setStatus((prev) => {
      const copy = { ...prev };
      if (next) copy[key] = next;
      else delete copy[key];
      return copy;
    });
  };

  const savePrefs = async (
    key: SectionKey,
    next: { language?: AppLanguage; toggle?: { key: ReminderToggleKey; value: boolean } }
  ) => {
    if (!user?.id) return;
    markStatus(key, { kind: 'saving' });
    try {
      const saved = await upsertNotificationPreferences({
        userId: user.id,
        ...(next.language ? { preferredLanguage: next.language } : {}),
        ...(next.toggle ? { [TOGGLE_INPUT[next.toggle.key]]: next.toggle.value } : {}),
      });
      setPrefs(saved);
      if (next.toggle?.key === 'cycle_reminders') {
        if (next.toggle.value) {
          const cycleSnapshot = await loadCycleState(user.id);
          await syncReminders(cycleSnapshot, true);
        } else {
          await cancelCycleReminders();
        }
      } else if (next.toggle) {
        await syncAllReminders(user.id, { prompt: next.toggle.value });
      }
      markStatus(key, { kind: 'saved' });
    } catch (e) {
      markStatus(key, {
        kind: 'error',
        text: e instanceof Error ? e.message : 'Could not save. Check your connection.',
      });
    }
  };

  const saveMedical = async (next: {
    bloodGroup?: string;
    allergies?: string;
    notes?: string;
  }) => {
    if (!user?.id) return;
    markStatus('medical', { kind: 'saving' });
    try {
      await upsertEmergencyProfile({
        userId: user.id,
        bloodGroup: next.bloodGroup !== undefined ? next.bloodGroup || null : undefined,
        allergies: next.allergies !== undefined ? next.allergies.trim() || null : undefined,
        notes: next.notes !== undefined ? next.notes.trim() || null : undefined,
      });
      markStatus('medical', { kind: 'saved' });
    } catch (e) {
      markStatus('medical', {
        kind: 'error',
        text: e instanceof Error ? e.message : 'Could not save medical info.',
      });
    }
  };

  const resetContactForm = () => {
    setEditingId(null);
    setFormOpen(false);
    setName('');
    setPhone('');
    setRelationship('');
  };

  const startEdit = (contact: EmergencyContact) => {
    setEditingId(contact.id);
    setFormOpen(true);
    setName(contact.name);
    setPhone(contact.phone);
    setRelationship(contact.relationship ?? '');
    markStatus('contacts', null);
  };

  const saveContact = async () => {
    if (!user?.id) return;
    if (!name.trim()) {
      markStatus('contacts', { kind: 'error', text: 'Enter the contact’s name.' });
      return;
    }
    if (!isValidNigeriaPhone(phone)) {
      markStatus('contacts', {
        kind: 'error',
        text: 'Enter a valid Nigerian phone number, e.g. 0803 000 0000.',
      });
      return;
    }
    markStatus('contacts', { kind: 'saving' });
    try {
      if (editingId) {
        await updateEmergencyContact({
          id: editingId,
          name: name.trim(),
          phone: normalizeNigeriaPhone(phone),
          relationship: relationship || null,
        });
      } else {
        await upsertEmergencyContact({
          userId: user.id,
          name: name.trim(),
          phone: normalizeNigeriaPhone(phone),
          relationship: relationship || undefined,
          isPrimary: contacts.length === 0,
        });
      }
      setContacts(await listEmergencyContacts(user.id));
      resetContactForm();
      markStatus('contacts', { kind: 'saved' });
    } catch (e) {
      markStatus('contacts', {
        kind: 'error',
        text: e instanceof Error ? e.message : 'Could not save contact.',
      });
    }
  };

  const confirmDelete = (contact: EmergencyContact) => {
    appAlert('Remove contact?', `${contact.name} will no longer get your SOS alerts.`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          void (async () => {
            if (!user?.id) return;
            markStatus('contacts', { kind: 'saving' });
            try {
              await deleteEmergencyContact(contact.id);
              setContacts(await listEmergencyContacts(user.id));
              if (editingId === contact.id) resetContactForm();
              markStatus('contacts', { kind: 'saved' });
            } catch (e) {
              markStatus('contacts', {
                kind: 'error',
                text: e instanceof Error ? e.message : 'Could not remove contact.',
              });
            }
          })(),
      },
    ]);
  };

  return (
    <Screen style={styles.safe} contentStyle={styles.screen}>
      <AppHeader />

      <LinearGradient
        colors={['#6B1248', '#5E0B3C', '#4A0830']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarLetter}>{firstName.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.heroCopy}>
          <Text style={styles.heroName}>{profile?.full_name || 'Your profile'}</Text>
          <Text style={styles.heroSub} numberOfLines={1}>
            {profile?.phone || user?.email || 'Signed in'}
          </Text>
          <View style={styles.heroPill}>
            <SymbolView
              name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
              tintColor={C.purple}
              size={12}
            />
            <Text style={styles.heroPillText}>{weekLine}</Text>
          </View>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={C.purple} />
          <Text style={styles.muted}>Loading your settings…</Text>
        </View>
      ) : null}
      {loadError ? (
        <Pressable onPress={() => void load()} style={styles.errorCard} accessibilityRole="button">
          <Text style={styles.errorText}>{loadError}</Text>
          <Text style={styles.retryText}>Tap to try again</Text>
        </Pressable>
      ) : null}

      <Section
        icon="person.2.fill"
        androidIcon="group"
        title="Emergency contacts"
        subtitle="These people get a text with your location when you send an SOS."
        status={status.contacts}
      >
        {contacts.length === 0 ? (
          <Text style={styles.emptyHint}>
            No contacts yet. Add at least one person who can help you quickly.
          </Text>
        ) : (
          contacts.map((contact) => (
            <View key={contact.id} style={styles.contactRow}>
              <View style={styles.contactAvatar}>
                <Text style={styles.contactLetter}>{contact.name.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.contactName}>
                  {contact.name}
                  {contact.is_primary ? '  · Main contact' : ''}
                </Text>
                <Text style={styles.contactPhone}>
                  {[contact.relationship, contact.phone].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <IconButton
                ios="pencil"
                android="edit"
                label={`Edit ${contact.name}`}
                onPress={() => startEdit(contact)}
              />
              <IconButton
                ios="trash"
                android="delete"
                label={`Remove ${contact.name}`}
                onPress={() => confirmDelete(contact)}
              />
            </View>
          ))
        )}

        {formOpen ? (
          <View style={styles.contactForm}>
            <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Chidi Okafor" />
            <Field
              label="Phone number"
              value={phone}
              onChangeText={setPhone}
              placeholder="0803 000 0000"
              keyboardType="phone-pad"
            />
            <Text style={styles.fieldLabel}>Relationship (optional)</Text>
            <View style={styles.chipRow}>
              {RELATIONSHIPS.map((item) => {
                const on = relationship === item;
                return (
                  <Chip
                    key={item}
                    label={item}
                    on={on}
                    onPress={() => setRelationship(on ? '' : item)}
                  />
                );
              })}
            </View>
            <View style={styles.formActions}>
              <Pressable
                onPress={resetContactForm}
                style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.ghostBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void saveContact()}
                style={({ pressed }) => [styles.solidBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.solidBtnText}>{editingId ? 'Save changes' : 'Add contact'}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => {
              resetContactForm();
              setFormOpen(true);
            }}
            style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.ghostBtnText}>+ Add a contact</Text>
          </Pressable>
        )}
      </Section>

      <Section
        icon="cross.case.fill"
        androidIcon="medical_services"
        title="Medical info for emergencies"
        subtitle="Shared with your contacts and hospital when you send an SOS."
        status={status.medical}
      >
        <Text style={styles.fieldLabel}>Blood group</Text>
        <View style={styles.chipRow}>
          {BLOOD_GROUPS.map((group) => {
            const on = bloodGroup === group;
            return (
              <Chip
                key={group}
                label={group}
                on={on}
                onPress={() => {
                  const next = on ? '' : group;
                  setBloodGroup(next);
                  void saveMedical({ bloodGroup: next });
                }}
              />
            );
          })}
        </View>
        <Field
          label="Allergies"
          value={allergies}
          onChangeText={setAllergies}
          onBlur={() => void saveMedical({ allergies })}
          placeholder="e.g. penicillin, none"
        />
        <Field
          label="Anything a doctor should know"
          value={emergencyNotes}
          onChangeText={setEmergencyNotes}
          onBlur={() => void saveMedical({ notes: emergencyNotes })}
          placeholder="e.g. previous C-section, sickle cell"
          multiline
        />
        <Pressable
          onPress={() => router.push('/hospital')}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Choose your hospital"
        >
          <View style={styles.flex}>
            <Text style={styles.fieldLabel}>My hospital</Text>
            <Text style={styles.linkValue}>{hospitalName ?? 'Not chosen yet'}</Text>
          </View>
          <Text style={styles.linkAction}>{hospitalName ? 'Change' : 'Choose'}</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/chat')}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Doctor messages"
        >
          <View style={styles.flex}>
            <Text style={styles.fieldLabel}>Doctor messages</Text>
            <Text style={styles.linkValue}>Chat with doctors who accepted your booking</Text>
          </View>
          <Text style={styles.linkAction}>Open</Text>
        </Pressable>
      </Section>

      <Section
        icon="bell.fill"
        androidIcon="notifications"
        title="Reminders"
        subtitle="Gentle reminders on this phone."
        status={status.reminders}
      >
        {REMINDER_TOGGLES.map((toggle) => (
          <SwitchRow
            key={toggle.key}
            label={toggle.label}
            value={reminders[toggle.key]}
            onChange={(v) => {
              setReminders((prev) => ({ ...prev, [toggle.key]: v }));
              void savePrefs('reminders', { toggle: { key: toggle.key, value: v } });
            }}
          />
        ))}
        <SwitchRow
          label="Sound and vibration on kick and contraction trackers"
          value={feedbackOn}
          onChange={(v) => {
            setFeedbackOn(v);
            void setFeedbackEnabled(v);
          }}
        />
        <Pressable
          onPress={() => router.push('/cycle/settings')}
          accessibilityRole="button"
          accessibilityLabel="Cycle notification and privacy settings"
          hitSlop={6}
        >
          <Text style={{ color: C.purple, fontWeight: '600', fontSize: 14, paddingVertical: 6 }}>
            Cycle notification & privacy settings
          </Text>
        </Pressable>
      </Section>

      <Section
        icon="globe"
        androidIcon="language"
        title="Language"
        subtitle="Some screens are still in English while translations are completed."
        status={status.language}
      >
        <View style={styles.chipRow}>
          {LANGS.map((code) => (
            <Chip
              key={code}
              label={LANGUAGE_LABELS[code]}
              on={language === code}
              onPress={() => {
                setLanguage(code);
                void savePrefs('language', { language: code });
              }}
            />
          ))}
        </View>
      </Section>

      <Section icon="lock.shield.fill" androidIcon="security" title="Your privacy">
        <Text style={styles.privacyBody}>
          Your health information is private. Your hospital only sees what you choose to share, and
          you can change that any time under My hospital.
        </Text>
      </Section>

      <Pressable
        onPress={() =>
          appAlert('Log out?', 'You will need your phone number and password to log back in.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Log out', style: 'destructive', onPress: () => void signOut() },
          ])
        }
        style={({ pressed }) => [styles.logoutBtn, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <SymbolView
          name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
          tintColor={C.sos}
          size={18}
        />
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
    </Screen>
  );
}

type SectionIcon = 'person.2.fill' | 'cross.case.fill' | 'bell.fill' | 'globe' | 'lock.shield.fill';
type SectionAndroidIcon = 'group' | 'medical_services' | 'notifications' | 'language' | 'security';

function Section({
  icon,
  androidIcon,
  title,
  subtitle,
  status,
  children,
}: {
  icon: SectionIcon;
  androidIcon: SectionAndroidIcon;
  title: string;
  subtitle?: string;
  status?: SectionStatus;
  children: ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardIcon}>
          <SymbolView
            name={{ ios: icon, android: androidIcon, web: androidIcon }}
            tintColor={C.purple}
            size={18}
          />
        </View>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>{title}</Text>
          {subtitle ? <Text style={styles.cardSub}>{subtitle}</Text> : null}
        </View>
        {status?.kind === 'saving' ? <ActivityIndicator color={C.purple} size="small" /> : null}
        {status?.kind === 'saved' ? <Text style={styles.savedText}>Saved</Text> : null}
      </View>
      {status?.kind === 'error' ? <Text style={styles.errorText}>{status.text}</Text> : null}
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}

function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.switchRow}>
      <Text style={styles.switchLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ false: '#E5D6DF', true: '#C9A0B8' }}
        thumbColor={value ? '#5E0B3C' : '#F8F1F4'}
      />
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function IconButton({
  ios,
  android,
  label,
  onPress,
}: {
  ios: 'pencil' | 'trash';
  android: 'edit' | 'delete';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <SymbolView name={{ ios, android, web: android }} tintColor={C.purple} size={17} />
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  keyboardType,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  keyboardType?: 'default' | 'phone-pad';
  multiline?: boolean;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <RNTextInput
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        accessibilityLabel={label}
        style={[styles.fieldInput, multiline && styles.fieldMultiline]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#FDF8F5' },
  screen: {
    backgroundColor: '#FDF8F5',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 40,
    gap: 12,
  },
  flex: { flex: 1 },
  pressed: { opacity: 0.9 },
  muted: { color: C.muted, fontSize: 14 },

  hero: {
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: C.white, fontSize: 26, fontWeight: '800' },
  heroCopy: { flex: 1, gap: 3 },
  heroName: { color: C.white, fontSize: 20, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  heroPill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: C.white,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroPillText: { color: C.purple, fontSize: 13, fontWeight: '700' },

  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  errorCard: {
    backgroundColor: '#FFF5F4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F0C9C4',
    padding: 12,
    gap: 4,
  },
  retryText: { color: C.purple, fontSize: 13, fontWeight: '700' },

  card: {
    backgroundColor: C.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(91,27,65,0.06)',
    shadowColor: '#8B5A6B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
    gap: 12,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F8EAF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: C.purple, fontSize: 17, fontWeight: '800' },
  cardSub: { color: C.muted, fontSize: 13, lineHeight: 18, marginTop: 1 },
  cardBody: { gap: 10 },
  savedText: { color: '#2F6F4E', fontSize: 13, fontWeight: '700' },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 40,
    justifyContent: 'center',
    backgroundColor: '#F4EBF0',
  },
  chipOn: { backgroundColor: '#5E0B3C' },
  chipText: { color: C.purple, fontSize: 14, fontWeight: '700' },
  chipTextOn: { color: C.white },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  switchLabel: { flex: 1, color: C.ink, fontSize: 15, fontWeight: '600', lineHeight: 20 },

  fieldWrap: { gap: 5 },
  fieldLabel: { color: C.ink, fontSize: 14, fontWeight: '700' },
  fieldInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DFE5',
    backgroundColor: '#FFFBFC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.ink,
    fontSize: 16,
  },
  fieldMultiline: { minHeight: 76, textAlignVertical: 'top' },

  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    backgroundColor: '#FBF4F6',
    padding: 12,
    minHeight: 56,
  },
  linkValue: { color: C.muted, fontSize: 14, marginTop: 2 },
  linkAction: { color: C.purple, fontSize: 15, fontWeight: '800' },

  emptyHint: { color: C.muted, fontSize: 14, lineHeight: 20 },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  contactAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3E4EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactLetter: { color: C.purple, fontSize: 16, fontWeight: '800' },
  contactName: { color: C.purple, fontSize: 15, fontWeight: '700' },
  contactPhone: { color: C.muted, fontSize: 13, marginTop: 1 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F8EAF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactForm: {
    gap: 10,
    borderRadius: 14,
    backgroundColor: '#FBF4F6',
    padding: 12,
  },
  formActions: { flexDirection: 'row', gap: 8 },
  ghostBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.purpleBorder,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: { color: C.purple, fontSize: 15, fontWeight: '700' },
  solidBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#5E0B3C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidBtnText: { color: C.white, fontSize: 15, fontWeight: '800' },

  privacyBody: { color: C.muted, fontSize: 14, lineHeight: 20 },
  errorText: { color: C.sos, fontSize: 14, fontWeight: '600' },

  logoutBtn: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#F0C4BE',
    backgroundColor: '#FFF8F7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  logoutText: { color: C.sos, fontSize: 15, fontWeight: '800' },
});
