import { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  TextInput as RNTextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField, Screen, Text } from '@/components/ui';
import { home as C } from '@/constants/homeDesign';
import { radii, spacing } from '@/constants/theme';
import { updateProfile } from '@/features/auth/api';
import { upsertEmergencyContact } from '@/features/emergency/api';
import { createPregnancy } from '@/features/pregnancy/api';
import { isValidNigeriaPhone, normalizeNigeriaPhone } from '@/lib/auth/phone';
import {
  eddFromLmp,
  formatDueDate,
  resolveEstimatedDueDate,
  type DatingMethod,
} from '@/lib/pregnancy/calculations';
import { syncAllReminders } from '@/lib/notifications/reminders/sync';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';

type Step = 1 | 2 | 3;

const logoMark = require('../../../assets/images/home/logo-clear.png');
const watermark = require('../../../assets/images/home/onboarding-watermark.jpg');

const RELATIONSHIPS = [
  'Husband',
  'Partner',
  'Sister',
  'Mother',
  'Brother',
  'Friend',
  'Midwife',
  'Other',
] as const;

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const setPregnancy = usePregnancyStore((s) => s.setPregnancy);

  const [step, setStep] = useState<Step>(profile?.onboarding_completed ? 3 : 1);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [emergencyRelationship, setEmergencyRelationship] = useState('');
  const [showRelationships, setShowRelationships] = useState(false);
  const [datingMethod, setDatingMethod] = useState<DatingMethod>('lmp');
  const [lmp, setLmp] = useState('');
  const [edd, setEdd] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [invalid, setInvalid] = useState<{
    fullName?: boolean;
    phone?: boolean;
    emergencyName?: boolean;
    emergencyPhone?: boolean;
    dating?: boolean;
  }>({});

  const previewEdd = useMemo(() => {
    if (datingMethod === 'lmp' && lmp) {
      const computed = eddFromLmp(lmp);
      return computed ? format(computed, 'yyyy-MM-dd') : null;
    }
    return edd || null;
  }, [datingMethod, lmp, edd]);

  const clearError = () => {
    setError(null);
    setInvalid({});
  };

  const hasEmergencyContact = !!emergencyName.trim() || !!emergencyPhone.trim();

  const goStep2 = () => {
    const missingName = !fullName.trim();
    const badPhone = !!phone.trim() && !isValidNigeriaPhone(phone);
    const missingEmergencyName = hasEmergencyContact && !emergencyName.trim();
    const badEmergencyPhone = hasEmergencyContact && !isValidNigeriaPhone(emergencyPhone);

    if (missingName || badPhone || missingEmergencyName || badEmergencyPhone) {
      setInvalid({
        fullName: missingName,
        phone: badPhone,
        emergencyName: missingEmergencyName,
        emergencyPhone: badEmergencyPhone,
      });
      if (missingName) {
        setError({
          title: 'Name needed',
          message: 'Enter your full name to continue.',
        });
      } else if (badPhone) {
        setError({
          title: 'Check your phone number',
          message: 'Use a Nigerian number like 0803 000 0000, or leave it empty.',
        });
      } else {
        setError({
          title: 'Finish the emergency contact',
          message:
            'Add both a name and a Nigerian number (like 0803 000 0000), or clear both and add one later.',
        });
      }
      return;
    }
    clearError();
    setStep(2);
  };

  const goStep3 = () => {
    const estimatedDueDate = resolveEstimatedDueDate({
      datingMethod,
      lastMenstrualPeriod: lmp || null,
      estimatedDueDate: edd || previewEdd,
    });
    if (!estimatedDueDate) {
      setInvalid({ dating: true });
      setError({
        title: 'Date needed',
        message: 'Pick a last period or due date to continue.',
      });
      return;
    }
    clearError();
    setStep(3);
  };

  const finish = async () => {
    if (!user?.id) {
      setError({
        title: 'Sign in required',
        message: 'Please sign in again to finish setup.',
      });
      return;
    }

    const estimatedDueDate = resolveEstimatedDueDate({
      datingMethod,
      lastMenstrualPeriod: lmp || null,
      estimatedDueDate: edd || previewEdd,
    });

    if (!estimatedDueDate) {
      setInvalid({ dating: true });
      setError({
        title: 'Date needed',
        message: 'Pick a last period or due date to continue.',
      });
      return;
    }

    setLoading(true);
    clearError();
    try {
      await updateProfile({
        userId: user.id,
        fullName: fullName.trim(),
        phone: phone.trim() ? normalizeNigeriaPhone(phone) : undefined,
        onboardingCompleted: true,
      });

      if (hasEmergencyContact) {
        await upsertEmergencyContact({
          userId: user.id,
          name: emergencyName.trim(),
          phone: normalizeNigeriaPhone(emergencyPhone),
          relationship: emergencyRelationship.trim() || undefined,
          isPrimary: true,
        });
      }

      const pregnancy = await createPregnancy({
        userId: user.id,
        datingMethod,
        lastMenstrualPeriod: datingMethod === 'lmp' ? lmp : null,
        estimatedDueDate: format(estimatedDueDate, 'yyyy-MM-dd'),
      });

      await setPregnancy(pregnancy);
      await refreshProfile();
      void syncAllReminders(user.id, { prompt: true, force: true });
      router.replace('/(tabs)');
    } catch (e) {
      setError({
        title: 'Couldn’t finish setup',
        message: e instanceof Error ? e.message : 'Please try again in a moment.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <Image source={watermark} style={styles.watermark} resizeMode="contain" />

      <Screen
        style={styles.safe}
        contentStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 20 }]}
      >
        {/* Header — back + brand (matches reference) */}
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              if (step === 1) {
                if (router.canGoBack()) router.back();
                else router.replace('/welcome');
              } else {
                setStep((step - 1) as Step);
              }
            }}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <SymbolView
              name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
              tintColor={C.purple}
              size={18}
            />
          </Pressable>

          <View style={styles.brandRow}>
            <Image source={logoMark} style={styles.logo} resizeMode="contain" />
            <View>
              <Text style={styles.brandName}>Nneka</Text>
              <Text style={styles.brandTag}>Mother & Child Care</Text>
            </View>
          </View>
        </View>

        <View style={styles.setupRow}>
          <Text style={styles.setupLabel}>
            <Text style={styles.setupBold}>Setup</Text>
            {' · Step '}
            {step}
            {' of 3'}
          </Text>
          <View style={styles.progressTrack}>
            {[1, 2, 3].map((n) => (
              <View key={n} style={[styles.progressSeg, step >= n && styles.progressSegOn]} />
            ))}
          </View>
        </View>

        {step === 1 ? (
          <View style={styles.panel}>
            <Text style={styles.title}>About You</Text>
            <Text style={styles.support}>
              We only ask for what is needed to personalise your care journey and reach help fast.
            </Text>

            <View style={styles.sectionHead}>
              <SymbolView
                name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                tintColor={C.purple}
                size={16}
              />
              <Text style={styles.sectionTitle}>Your Details</Text>
            </View>

            <IconField
              icon="person"
              value={fullName}
              onChangeText={(t) => {
                setFullName(t);
                if (invalid.fullName) clearError();
              }}
              autoCapitalize="words"
              placeholder="Full name"
              accessibilityLabel="Full name"
              invalid={invalid.fullName}
            />
            <IconField
              icon="phone"
              value={phone}
              onChangeText={(t) => {
                setPhone(t);
                if (invalid.phone) clearError();
              }}
              keyboardType="phone-pad"
              placeholder="Your phone (optional)"
              accessibilityLabel="Your phone"
              invalid={invalid.phone}
            />

            <View
              style={[
                styles.emergencyCard,
                (invalid.emergencyName || invalid.emergencyPhone) && styles.emergencyCardError,
              ]}
            >
              <View style={styles.emergencyHeader}>
                <View style={styles.sirenBox}>
                  <SymbolView
                    name={{ ios: 'light.beacon.max.fill', android: 'campaign', web: 'campaign' }}
                    tintColor="#E23B3B"
                    size={16}
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.emergencyTitle}>Emergency contact (recommended)</Text>
                  <Text style={styles.emergencyHint}>
                    We text this person your location if you press SOS. You can skip this and
                    add someone later in Me.
                  </Text>
                </View>
              </View>

              <IconField
                icon="person"
                value={emergencyName}
                onChangeText={(t) => {
                  setEmergencyName(t);
                  if (invalid.emergencyName) clearError();
                }}
                autoCapitalize="words"
                placeholder="Contact name"
                accessibilityLabel="Contact name"
                invalid={invalid.emergencyName}
              />
              <IconField
                icon="phone"
                value={emergencyPhone}
                onChangeText={(t) => {
                  setEmergencyPhone(t);
                  if (invalid.emergencyPhone) clearError();
                }}
                keyboardType="phone-pad"
                placeholder="Contact phone"
                accessibilityLabel="Contact phone"
                invalid={invalid.emergencyPhone}
              />

              <Pressable
                onPress={() => setShowRelationships(true)}
                style={({ pressed }) => [styles.inputShell, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Relationship"
              >
                <SymbolView
                  name={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
                  tintColor={C.purple}
                  size={18}
                />
                <Text
                  style={[
                    styles.inputText,
                    !emergencyRelationship && styles.placeholder,
                    styles.flex,
                  ]}
                  numberOfLines={1}
                >
                  {emergencyRelationship || 'Relationship (optional)'}
                </Text>
                <SymbolView
                  name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
                  tintColor={C.muted}
                  size={16}
                />
              </Pressable>
            </View>

            {error && step === 1 ? (
              <ErrorBanner title={error.title} message={error.message} onDismiss={clearError} />
            ) : null}

            <PrimaryButton
              title={hasEmergencyContact ? 'Continue' : 'Continue without a contact'}
              onPress={goStep2}
            />
          </View>
        ) : null}

        {step === 2 ? (
          <View style={styles.panel}>
            <Text style={styles.title}>Date your pregnancy</Text>
            <Text style={styles.support}>
              Choose what you know. Any one of these is enough.
            </Text>

            <View style={styles.methodRow}>
              {(
                [
                  ['lmp', 'First day of last period'],
                  ['edd', 'Due date from clinic'],
                  ['ultrasound', 'Ultrasound due date'],
                ] as const
              ).map(([value, label]) => {
                const on = datingMethod === value;
                return (
                  <Pressable
                    key={value}
                    onPress={() => setDatingMethod(value)}
                    style={[styles.chip, on && styles.chipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {datingMethod === 'lmp' ? (
              <DateField
                value={lmp}
                onChange={(next) => {
                  setLmp(next);
                  if (invalid.dating) clearError();
                }}
                placeholder="Select last period"
                accessibilityLabel="Last menstrual period"
                invalid={invalid.dating}
                maximumDate={new Date()}
              />
            ) : (
              <DateField
                value={edd}
                onChange={(next) => {
                  setEdd(next);
                  if (invalid.dating) clearError();
                }}
                placeholder="Select due date"
                accessibilityLabel="Estimated due date"
                invalid={invalid.dating}
                minimumDate={new Date()}
              />
            )}

            <Text style={styles.emergencyHint}>
              {datingMethod === 'lmp'
                ? 'The first day of your last period. We work out your due date from it.'
                : datingMethod === 'ultrasound'
                  ? 'Use the due date written on your scan report.'
                  : 'The due date your midwife or doctor gave you.'}
            </Text>

            {previewEdd ? (
              <View style={styles.eddBanner}>
                <Text style={styles.eddLabel}>Estimated due date</Text>
                <Text style={styles.eddValue}>{formatDueDate(previewEdd)}</Text>
              </View>
            ) : null}

            {error && step === 2 ? (
              <ErrorBanner title={error.title} message={error.message} onDismiss={clearError} />
            ) : null}

            <PrimaryButton title="Continue" onPress={goStep3} />
            <SecondaryButton title="Back" onPress={() => setStep(1)} />
          </View>
        ) : null}

        {step === 3 ? (
          <View style={styles.panel}>
            <Text style={styles.title}>You are ready</Text>
            <Text style={styles.support}>
              Nneka will track your pregnancy week, remind you about antenatal care, and keep SOS
              close when you need it.
            </Text>

            <View style={styles.summary}>
              <SummaryRow label="Name" value={fullName.trim() || '—'} />
              <SummaryRow label="Your phone" value={phone.trim() || '—'} />
              <SummaryRow
                label="Emergency contact"
                value={
                  emergencyName.trim()
                    ? `${emergencyName.trim()} · ${normalizeNigeriaPhone(emergencyPhone)}`
                    : 'Not added yet. You can add one in Me.'
                }
              />
              <SummaryRow
                label="Due date"
                value={previewEdd ? formatDueDate(previewEdd) : '—'}
              />
            </View>

            {error && step === 3 ? (
              <ErrorBanner title={error.title} message={error.message} onDismiss={clearError} />
            ) : null}

            <PrimaryButton title="Enter Nneka" loading={loading} onPress={() => void finish()} />
            <SecondaryButton title="Back" onPress={() => setStep(2)} />
          </View>
        ) : null}
      </Screen>

      <Modal
        visible={showRelationships}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRelationships(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowRelationships(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Relationship</Text>
            {RELATIONSHIPS.map((item) => (
              <Pressable
                key={item}
                onPress={() => {
                  setEmergencyRelationship(item);
                  setShowRelationships(false);
                }}
                style={({ pressed }) => [
                  styles.modalItem,
                  emergencyRelationship === item && styles.modalItemOn,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.modalItemText,
                    emergencyRelationship === item && styles.modalItemTextOn,
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

function ErrorBanner({
  title,
  message,
  onDismiss,
}: {
  title: string;
  message: string;
  onDismiss: () => void;
}) {
  return (
    <View style={styles.errorBanner} accessibilityRole="alert">
      <View style={styles.errorIconWrap}>
        <SymbolView
          name={{
            ios: 'exclamationmark.triangle.fill',
            android: 'warning',
            web: 'warning',
          }}
          tintColor="#C43B2E"
          size={18}
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.errorTitle}>{title}</Text>
        <Text style={styles.errorMessage}>{message}</Text>
      </View>
      <Pressable
        onPress={onDismiss}
        hitSlop={10}
        style={({ pressed }) => [styles.errorDismiss, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Dismiss error"
      >
        <SymbolView
          name={{ ios: 'xmark', android: 'close', web: 'close' }}
          tintColor="#9A5A54"
          size={12}
        />
      </Pressable>
    </View>
  );
}

function IconField({
  icon,
  invalid,
  ...rest
}: TextInputProps & {
  icon: 'person' | 'phone' | 'calendar';
  invalid?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const symbol =
    icon === 'person'
      ? { ios: 'person.fill' as const, android: 'person' as const, web: 'person' as const }
      : icon === 'phone'
        ? { ios: 'phone.fill' as const, android: 'phone' as const, web: 'phone' as const }
        : {
            ios: 'calendar' as const,
            android: 'calendar_today' as const,
            web: 'calendar_today' as const,
          };

  return (
    <View
      style={[
        styles.inputShell,
        focused && styles.inputFocused,
        invalid && styles.inputInvalid,
      ]}
    >
      <SymbolView name={symbol} tintColor={invalid ? '#C43B2E' : C.purple} size={18} />
      <RNTextInput
        {...rest}
        placeholderTextColor={invalid ? '#C48B86' : '#A898A4'}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={styles.rnInput}
      />
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function PrimaryButton({
  title,
  onPress,
  loading,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => [
        styles.primaryBtn,
        (pressed || loading) && styles.pressed,
        loading && styles.disabled,
      ]}
      accessibilityRole="button"
    >
      <Text style={styles.primaryLabel}>{loading ? 'Please wait…' : title}</Text>
      {!loading ? (
        <SymbolView
          name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
          tintColor={C.white}
          size={16}
        />
      ) : null}
    </Pressable>
  );
}

function SecondaryButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      <Text style={styles.secondaryLabel}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.white,
  },
  watermark: {
    position: 'absolute',
    top: 48,
    right: -28,
    width: 160,
    height: 160,
    opacity: 0.18,
  },
  safe: {
    backgroundColor: 'transparent',
  },
  content: {
    gap: 12,
  },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logo: {
    width: 32,
    height: 32,
  },
  brandName: {
    color: C.purple,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 19,
  },
  brandTag: {
    color: C.purple,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    opacity: 0.85,
  },
  setupRow: {
    gap: 8,
  },
  setupLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '500',
  },
  setupBold: {
    color: C.purple,
    fontWeight: '700',
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 7,
  },
  progressSeg: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E8E0E6',
  },
  progressSegOn: {
    backgroundColor: C.purple,
  },
  panel: {
    gap: 10,
  },
  title: {
    color: C.ink,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.4,
    lineHeight: 33,
  },
  support: {
    color: C.muted,
    fontSize: 15,
    lineHeight: 21,
    marginBottom: 2,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 2,
  },
  sectionTitle: {
    color: C.purple,
    fontSize: 14,
    fontWeight: '700',
  },
  inputShell: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E7DDE4',
    backgroundColor: C.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputFocused: {
    borderColor: C.purple,
  },
  inputInvalid: {
    borderColor: '#E8A39C',
    backgroundColor: '#FFF8F7',
  },
  rnInput: {
    flex: 1,
    color: C.ink,
    fontSize: 15,
    paddingVertical: 10,
  },
  inputText: {
    color: C.ink,
    fontSize: 15,
  },
  placeholder: {
    color: '#A898A4',
  },
  emergencyCard: {
    marginTop: 2,
    backgroundColor: '#F7F0FA',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EBDFF0',
    padding: 12,
    gap: 10,
  },
  emergencyCardError: {
    borderColor: '#E8A39C',
    backgroundColor: '#FDF4F3',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFF5F4',
    borderWidth: 1,
    borderColor: '#F0C9C4',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  errorIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FDE4E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    color: '#8F2F28',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  errorMessage: {
    color: '#A14A43',
    fontSize: 13,
    lineHeight: 18,
  },
  errorDismiss: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(196,59,46,0.08)',
  },
  emergencyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sirenBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FDE8E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyTitle: {
    color: C.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  emergencyHint: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 1,
  },
  methodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    borderWidth: 1.5,
    borderColor: C.purpleBorder,
    backgroundColor: C.white,
    borderRadius: radii.full,
    paddingHorizontal: spacing.base,
    paddingVertical: 10,
  },
  chipOn: {
    backgroundColor: C.purple,
    borderColor: C.purple,
  },
  chipText: {
    color: C.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  chipTextOn: {
    color: C.white,
  },
  eddBanner: {
    backgroundColor: C.purpleSoft,
    borderRadius: 16,
    padding: spacing.base,
    gap: 4,
  },
  eddLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  eddValue: {
    color: C.purple,
    fontSize: 18,
    fontWeight: '700',
  },
  summary: {
    backgroundColor: C.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E7DDE4',
    padding: spacing.base,
    gap: spacing.md,
  },
  summaryRow: { gap: 4 },
  summaryLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryValue: {
    color: C.ink,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  primaryBtn: {
    marginTop: 6,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: C.purple,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  primaryLabel: {
    color: C.white,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: {
    color: C.purple,
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: { opacity: 0.92 },
  disabled: { opacity: 0.7 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(43,16,42,0.35)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: C.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 34,
    gap: 4,
  },
  modalTitle: {
    color: C.ink,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
  },
  modalItem: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  modalItemOn: {
    backgroundColor: C.purpleSoft,
  },
  modalItemText: {
    color: C.ink,
    fontSize: 16,
    fontWeight: '500',
  },
  modalItemTextOn: {
    color: C.purple,
    fontWeight: '700',
  },
});
