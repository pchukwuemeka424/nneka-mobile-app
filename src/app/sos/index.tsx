import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { appAlert, Text } from '@/components/ui';
import { getEmergencyProfile, listEmergencyContacts, triggerSos } from '@/features/emergency/api';
import { getHospital } from '@/features/hospital/api';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';
import type { EmergencyContact, EmergencyProfile, Hospital } from '@/types/database';

const RED = '#D92D20';
const RED_PRESSED = '#B42318';
const RED_TINT = '#FEF3F2';
const GREEN = '#067647';
const GREEN_TINT = '#ECFDF3';
const BRAND = '#651143';
const BRAND_TINT = '#F9EEF4';
const INK = '#101828';
const BODY = '#475467';
const MUTED = '#667085';
const BORDER = '#EAECF0';
const BG = '#F9FAFB';
const WHITE = '#FFFFFF';

const DANGER_SIGNS = [
  'Heavy bleeding',
  'Fits or fainting',
  'Severe difficulty breathing',
  'Baby moving less than usual',
];

function phoneHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  return digits ? `tel:${digits}` : null;
}

function smsHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  return digits ? `sms:${digits}` : null;
}

function formatPhone(phone: string) {
  const raw = phone.replace(/\s+/g, '');
  const m = raw.match(/^(\+234)(\d{3})(\d{3})(\d{4})$/);
  if (m) return `${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
  return phone.trim();
}

function samePhone(a?: string, b?: string) {
  const da = (a ?? '').replace(/\D/g, '').slice(-10);
  const db = (b ?? '').replace(/\D/g, '').slice(-10);
  return da.length === 10 && da === db;
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

type SendResult = { ok: boolean; title: string; body: string };

export default function SosScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const pregnancy = usePregnancyStore((s) => s.pregnancy);
  const [loading, setLoading] = useState(false);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [result, setResult] = useState<SendResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [profile, setProfile] = useState<EmergencyProfile | null>(null);
  const [hospital, setHospital] = useState<Hospital | null>(null);

  const loadContacts = useCallback(() => {
    if (!userId) return;
    void Promise.all([listEmergencyContacts(userId), getEmergencyProfile(userId)])
      .then(async ([c, p]) => {
        setContacts(c);
        setProfile(p);
        setError(null);
        setHospital(p?.hospital_id ? await getHospital(p.hospital_id).catch(() => null) : null);
      })
      .catch(() =>
        setError('Could not load your contacts. You can still call 112 or send an SOS.')
      )
      .finally(() => setContactsLoading(false));
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      setContactsLoading(true);
      loadContacts();
    }, [userId, loadContacts])
  );

  useRealtimeTable(['emergency_contacts', 'emergency_profiles', 'hospitals'], loadContacts);

  const send = async () => {
    if (!userId) {
      setError('Please log in again to send an SOS.');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const sos = await triggerSos({ userId, pregnancyId: pregnancy?.id });
      const log = (Array.isArray(sos.deliveryLog) ? sos.deliveryLog : []) as {
        ok?: boolean;
        target?: string;
      }[];
      const reached = contacts
        .filter((c) => log.some((row) => row.ok && samePhone(row.target, c.phone)))
        .map((c) => c.name);

      if (sos.status === 'sent' || sos.status === 'acknowledged') {
        setResult({
          ok: true,
          title: 'Alert sent',
          body: reached.length
            ? `${joinNames(reached)} got a text with your location. Keep your phone close.`
            : 'Your alert was sent. Keep your phone close.',
        });
      } else {
        setResult({
          ok: false,
          title: 'We could not confirm the alert was delivered',
          body: 'Please call 112 and phone your contacts directly using the buttons below.',
        });
      }
    } catch {
      setResult({
        ok: false,
        title: 'SOS could not be sent',
        body: 'Check your internet connection. Call 112 and phone your contacts directly.',
      });
    } finally {
      setLoading(false);
    }
  };

  const confirmSend = () => {
    if (!contactsLoading && contacts.length === 0) {
      appAlert(
        'No emergency contacts yet',
        'Nobody will receive a text. Call 112 now, and add a contact so Nneka can alert them next time.',
        [
          { text: 'Call 112', onPress: () => void Linking.openURL('tel:112') },
          { text: 'Add a contact', onPress: () => router.push('/(tabs)/profile') },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }
    appAlert(
      'Send SOS alert?',
      'Your emergency contacts will get a text with your location.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Send now', style: 'destructive', onPress: () => void send() },
      ]
    );
  };

  const hospitalCall = hospital?.phone ? phoneHref(hospital.phone) : null;

  const recipientsText = contactsLoading
    ? 'Loading your contacts…'
    : contacts.length === 0
      ? 'No emergency contacts yet'
      : `Alerts ${joinNames(contacts.slice(0, 3).map((c) => c.name.split(' ')[0]))}${
          contacts.length > 3 ? ` and ${contacts.length - 3} more` : ''
        }`;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <SymbolView
              name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
              tintColor={INK}
              size={20}
            />
          </Pressable>
          <Text style={styles.headerTitle}>Emergency</Text>
          <View style={styles.iconButton} />
        </View>

        {/* Result */}
        {result ? (
          <View
            style={[
              styles.resultCard,
              { backgroundColor: result.ok ? GREEN_TINT : RED_TINT },
            ]}
            accessibilityRole="alert"
          >
            <View style={[styles.resultBar, { backgroundColor: result.ok ? GREEN : RED }]} />
            <SymbolView
              name={
                result.ok
                  ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                  : {
                      ios: 'exclamationmark.circle.fill',
                      android: 'error',
                      web: 'error',
                    }
              }
              tintColor={result.ok ? GREEN : RED}
              size={22}
            />
            <View style={styles.flex}>
              <Text style={[styles.resultTitle, { color: result.ok ? GREEN : RED_PRESSED }]}>
                {result.title}
              </Text>
              <Text style={styles.resultBody}>{result.body}</Text>
            </View>
          </View>
        ) : null}

        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>EMERGENCY ALERT</Text>
          <Text style={styles.heroTitle}>Need help right now?</Text>
          <Text style={styles.heroBody}>
            Your emergency contacts will receive a text with your location.
          </Text>

          <View style={styles.sosHalo}>
            <Pressable
              onPress={confirmSend}
              disabled={loading}
              style={({ pressed }) => [styles.sosButton, pressed && styles.sosButtonPressed]}
              accessibilityRole="button"
              accessibilityLabel="Send SOS alert"
              accessibilityHint={recipientsText}
            >
              {loading ? (
                <ActivityIndicator color={WHITE} size="large" />
              ) : (
                <>
                  <Text style={styles.sosLabel}>SOS</Text>
                  <Text style={styles.sosSub}>Tap to send</Text>
                </>
              )}
            </Pressable>
          </View>

          <View style={styles.recipients}>
            {contacts.length > 0 ? (
              <View style={styles.avatarStack}>
                {contacts.slice(0, 3).map((c, i) => (
                  <View key={c.id} style={[styles.stackAvatar, i > 0 && styles.stackOverlap]}>
                    <Text style={styles.stackAvatarText}>{initials(c.name)}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <Text style={styles.recipientsText}>
              {loading ? 'Sending your alert…' : recipientsText}
            </Text>
          </View>
        </View>

        {/* Call for help */}
        <Section title="Call for help">
          <ListRow
            iconBg={RED}
            icon={{ ios: 'phone.fill', android: 'call', web: 'call' }}
            title="Emergency services"
            subtitle="Call 112"
            trailing={<CallPill color={RED} label="Call" />}
            onPress={() => void Linking.openURL('tel:112')}
            accessibilityLabel="Call 112 emergency services"
          />
          <Divider />
          <ListRow
            iconBg={GREEN}
            icon={{ ios: 'cross.case.fill', android: 'local_hospital', web: 'local_hospital' }}
            title={hospital?.name ?? 'My hospital'}
            subtitle={
              hospitalCall
                ? formatPhone(hospital?.phone ?? '')
                : hospital
                  ? 'No phone number listed'
                  : 'Choose your hospital'
            }
            trailing={
              hospitalCall ? <CallPill color={GREEN} label="Call" /> : <Chevron />
            }
            onPress={() =>
              hospitalCall ? void Linking.openURL(hospitalCall) : router.push('/hospital')
            }
            accessibilityLabel={hospitalCall ? `Call ${hospital?.name}` : 'Choose my hospital'}
          />
        </Section>

        {/* Danger signs */}
        <Section title="Go to hospital now if you have">
          {DANGER_SIGNS.map((sign, i) => (
            <View key={sign}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.signRow}>
                <View style={styles.signIcon}>
                  <SymbolView
                    name={{
                      ios: 'exclamationmark.triangle.fill',
                      android: 'warning',
                      web: 'warning',
                    }}
                    tintColor={RED}
                    size={14}
                  />
                </View>
                <Text style={styles.signText}>{sign}</Text>
              </View>
            </View>
          ))}
        </Section>

        {/* Contacts */}
        <Section
          title="Emergency contacts"
          action={{ label: 'Manage', onPress: () => router.push('/(tabs)/profile') }}
        >
          {contactsLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={BRAND} />
            </View>
          ) : contacts.length === 0 ? (
            <View style={styles.emptyBlock}>
              <Text style={styles.emptyTitle}>No contacts added</Text>
              <Text style={styles.emptyBody}>
                Add someone Nneka can text with your location when you press SOS.
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)/profile')}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>Add a contact</Text>
              </Pressable>
            </View>
          ) : (
            contacts.slice(0, 5).map((c, i) => {
              const call = phoneHref(c.phone);
              const sms = smsHref(c.phone);
              return (
                <View key={c.id}>
                  {i > 0 ? <Divider /> : null}
                  <View style={styles.contactRow}>
                    <View style={styles.contactAvatar}>
                      <Text style={styles.contactAvatarText}>{initials(c.name)}</Text>
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {[c.relationship, formatPhone(c.phone)].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <Pressable
                      disabled={!sms}
                      onPress={() => sms && void Linking.openURL(sms)}
                      style={({ pressed }) => [styles.roundAction, pressed && styles.pressed]}
                      accessibilityRole="button"
                      accessibilityLabel={`Text ${c.name}`}
                    >
                      <SymbolView
                        name={{ ios: 'message.fill', android: 'chat_bubble', web: 'chat_bubble' }}
                        tintColor={BRAND}
                        size={18}
                      />
                    </Pressable>
                    <Pressable
                      disabled={!call}
                      onPress={() => call && void Linking.openURL(call)}
                      style={({ pressed }) => [styles.roundAction, pressed && styles.pressed]}
                      accessibilityRole="button"
                      accessibilityLabel={`Call ${c.name}`}
                    >
                      <SymbolView
                        name={{ ios: 'phone.fill', android: 'call', web: 'call' }}
                        tintColor={BRAND}
                        size={18}
                      />
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </Section>

        {/* Medical information */}
        <Section
          title="Medical information"
          action={{ label: 'Edit', onPress: () => router.push('/(tabs)/profile') }}
        >
          <InfoRow label="Blood group" value={profile?.blood_group} />
          <Divider />
          <InfoRow label="Allergies" value={profile?.allergies} />
          <Divider />
          <InfoRow label="Hospital" value={hospital?.name} />
        </Section>

        <View style={styles.footer}>
          <SymbolView
            name={{ ios: 'info.circle', android: 'info', web: 'info' }}
            tintColor={MUTED}
            size={16}
          />
          <Text style={styles.footerText}>
            Nneka does not replace emergency services. While you wait, stay somewhere safe, keep
            your phone charged, and tell someone nearby what is happening.
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

type SymbolName = {
  ios: 'phone.fill' | 'cross.case.fill';
  android: 'call' | 'local_hospital';
  web: 'call' | 'local_hospital';
};

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {action ? (
          <Pressable onPress={action.onPress} hitSlop={12} accessibilityRole="button">
            <Text style={styles.sectionAction}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function ListRow({
  iconBg,
  icon,
  title,
  subtitle,
  trailing,
  onPress,
  accessibilityLabel,
}: {
  iconBg: string;
  icon: SymbolName;
  title: string;
  subtitle: string;
  trailing: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
        <SymbolView name={icon} tintColor={WHITE} size={18} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {trailing}
    </Pressable>
  );
}

function CallPill({ color, label }: { color: string; label: string }) {
  return (
    <View style={[styles.callPill, { backgroundColor: color }]}>
      <Text style={styles.callPillText}>{label}</Text>
    </View>
  );
}

function Chevron() {
  return (
    <SymbolView
      name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
      tintColor={MUTED}
      size={16}
    />
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, !value && styles.infoEmpty]} numberOfLines={2}>
        {value?.trim() ? value : 'Not added'}
      </Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  scroll: { paddingHorizontal: 16, paddingBottom: 40, gap: 20 },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: INK, fontSize: 17, fontWeight: '700' },

  resultCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 16,
    padding: 16,
    paddingLeft: 20,
    overflow: 'hidden',
  },
  resultBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  resultTitle: { fontSize: 16, fontWeight: '700' },
  resultBody: { color: BODY, fontSize: 14, lineHeight: 20, marginTop: 2 },

  hero: {
    backgroundColor: WHITE,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  eyebrow: { color: RED, fontSize: 12, fontWeight: '700', letterSpacing: 1.2 },
  heroTitle: {
    color: INK,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'center',
  },
  heroBody: {
    color: BODY,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 300,
  },
  sosHalo: {
    width: 188,
    height: 188,
    borderRadius: 94,
    backgroundColor: RED_TINT,
    borderWidth: 1,
    borderColor: '#FECDCA',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  sosButton: {
    width: 148,
    height: 148,
    borderRadius: 74,
    backgroundColor: RED,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: RED,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  sosButtonPressed: { backgroundColor: RED_PRESSED, transform: [{ scale: 0.97 }] },
  sosLabel: { color: WHITE, fontSize: 40, lineHeight: 46, fontWeight: '800', letterSpacing: 2 },
  sosSub: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '600', marginTop: 2 },
  recipients: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20 },
  avatarStack: { flexDirection: 'row' },
  stackAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: BRAND_TINT,
    borderWidth: 2,
    borderColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackOverlap: { marginLeft: -10 },
  stackAvatarText: { color: BRAND, fontSize: 12, fontWeight: '700' },
  recipientsText: { color: BODY, fontSize: 14, fontWeight: '600' },

  section: { gap: 8 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sectionTitle: { color: INK, fontSize: 15, fontWeight: '700' },
  sectionAction: { color: BRAND, fontSize: 14, fontWeight: '600' },
  card: {
    backgroundColor: WHITE,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
  },
  divider: { height: 1, backgroundColor: BORDER, marginLeft: 68 },

  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    minHeight: 68,
  },
  rowPressed: { backgroundColor: BG },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { color: INK, fontSize: 15, fontWeight: '600' },
  rowSub: { color: MUTED, fontSize: 13, marginTop: 2 },
  callPill: {
    minHeight: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callPillText: { color: WHITE, fontSize: 14, fontWeight: '700' },

  signRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    minHeight: 52,
  },
  signIcon: {
    width: 40,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signText: { color: INK, fontSize: 15, fontWeight: '500', flex: 1 },

  loadingRow: { padding: 20, alignItems: 'center' },
  emptyBlock: { padding: 16, gap: 6 },
  emptyTitle: { color: INK, fontSize: 15, fontWeight: '600' },
  emptyBody: { color: MUTED, fontSize: 14, lineHeight: 20 },
  primaryButton: {
    marginTop: 8,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: { color: WHITE, fontSize: 15, fontWeight: '700' },

  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    minHeight: 68,
  },
  contactAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BRAND_TINT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactAvatarText: { color: BRAND, fontSize: 14, fontWeight: '700' },
  roundAction: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 16,
    minHeight: 52,
  },
  infoLabel: { color: MUTED, fontSize: 14 },
  infoValue: { color: INK, fontSize: 15, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  infoEmpty: { color: MUTED, fontWeight: '400' },

  footer: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  footerText: { color: MUTED, fontSize: 13, lineHeight: 19, flex: 1 },

  error: { color: RED, fontSize: 14, fontWeight: '600' },
});
