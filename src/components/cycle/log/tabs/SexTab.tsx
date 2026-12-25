import { Switch, View } from 'react-native';
import { format } from 'date-fns';

import { Body, Chip, cycleStyles } from '@/components/cycle/CycleUI';
import { LogChipGroup } from '@/components/cycle/log/LogChipGroup';
import { LogSection } from '@/components/cycle/log/LogSection';
import { Button, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { SEX_DRIVE_OPTIONS } from '@/content/cycle/logOptions';
import { keyToDisplayDate } from '@/lib/cycle/dates';
import type { assessSexualActivityRisks } from '@/lib/cycle/pregnancyAwareness';

import { Divider, INTIMACY_ACCENT, Notice, TabCard, tabStyles } from './shared';
import type { FormTabProps, Intimacy, Protection } from './types';

const PROTECTION_OPTIONS: { value: Protection; label: string }[] = [
  { value: 'protected', label: 'Protected' },
  { value: 'unprotected', label: 'Unprotected' },
  { value: 'unsure', label: 'Not sure' },
];

const METHODS = ['Condom', 'Pill', 'Injection', 'Implant', 'Intrauterine Device (coil)', 'Withdrawal', 'None', 'Other'];

type Props = FormTabProps & {
  sexualLogEnabled: boolean;
  enablingLog: boolean;
  canEnableLog: boolean;
  onEnableLog: () => void;
  intimacy: Intimacy;
  intimacyLoaded: boolean;
  updateIntimacy: (patch: Partial<Intimacy>) => void;
  sexRisks: ReturnType<typeof assessSexualActivityRisks> | null;
};

export function SexTab({
  form,
  update,
  disabled,
  sexualLogEnabled,
  enablingLog,
  canEnableLog,
  onEnableLog,
  intimacy,
  intimacyLoaded,
  updateIntimacy,
  sexRisks,
}: Props) {
  return (
    <TabCard>
      <LogSection variant="plain" title="Sex drive" ios="heart.fill" android="favorite" accent={INTIMACY_ACCENT}>
        <LogChipGroup
          options={SEX_DRIVE_OPTIONS}
          value={form.sexDrive}
          onChange={(v) => update('sexDrive', v)}
          accent={INTIMACY_ACCENT}
          disabled={disabled}
        />
      </LogSection>

      <Divider />

      <LogSection variant="plain" title="Sexual activity" ios="lock.fill" android="lock" accent={INTIMACY_ACCENT}>
        {!sexualLogEnabled ? (
          <View style={tabStyles.group}>
            <Body>
              Log sex privately to see your pregnancy chances and when a test is most informative. Optional, encrypted on our servers, and never sent to AI or notifications.
            </Body>
            <Button
              title={enablingLog ? 'Enabling…' : 'Enable private sex log'}
              variant="outline"
              disabled={enablingLog || !canEnableLog}
              onPress={onEnableLog}
            />
          </View>
        ) : (
          <View style={tabStyles.group}>
            <View style={tabStyles.switchRow}>
              <Text style={tabStyles.label}>Had sex on this day</Text>
              <Switch
                value={intimacy.hadSex}
                disabled={disabled || !intimacyLoaded}
                onValueChange={(v) => updateIntimacy({ hadSex: v })}
                trackColor={{ false: C.border, true: C.burgundy }}
              />
            </View>
            {intimacy.hadSex ? (
              <>
                <View style={cycleStyles.wrap}>
                  {PROTECTION_OPTIONS.map((opt) => (
                    <Chip
                      key={opt.value}
                      label={opt.label}
                      selected={intimacy.protection === opt.value}
                      onPress={() => updateIntimacy({ protection: opt.value })}
                    />
                  ))}
                </View>
                <Text style={tabStyles.label}>Method (optional)</Text>
                <View style={cycleStyles.wrap}>
                  {METHODS.map((m) => (
                    <Chip
                      key={m}
                      label={m}
                      selected={intimacy.method === m}
                      onPress={() => updateIntimacy({ method: intimacy.method === m ? null : m })}
                    />
                  ))}
                </View>
                <View style={tabStyles.switchRow}>
                  <Text style={tabStyles.label}>Emergency contraception taken</Text>
                  <Switch
                    value={intimacy.ec}
                    onValueChange={(v) => updateIntimacy({ ec: v })}
                    trackColor={{ false: C.border, true: C.burgundy }}
                  />
                </View>

                {sexRisks && sexRisks.items.length > 0 ? (
                  <Notice
                    tone={sexRisks.hasDanger ? 'danger' : 'warning'}
                    title={sexRisks.hasDanger ? 'Important health & pregnancy notice' : 'Health & pregnancy awareness'}
                  >
                    {sexRisks.items.map((item) => (
                      <View key={item.code} style={tabStyles.riskItem}>
                        <Text style={tabStyles.riskTitle}>{item.title}</Text>
                        <Text style={tabStyles.riskBody}>{item.body}</Text>
                      </View>
                    ))}
                    {sexRisks.suggestedTestDate ? (
                      <Text style={tabStyles.riskDate}>
                        Suggested pregnancy test date: {format(keyToDisplayDate(sexRisks.suggestedTestDate), 'EEE, d MMM')} (marked on your calendar).
                      </Text>
                    ) : null}
                  </Notice>
                ) : null}
              </>
            ) : null}
          </View>
        )}
      </LogSection>
    </TabCard>
  );
}
