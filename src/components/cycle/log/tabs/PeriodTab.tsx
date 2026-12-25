import { Pressable } from 'react-native';

import { Body } from '@/components/cycle/CycleUI';
import { LogChipGroup } from '@/components/cycle/log/LogChipGroup';
import { LogSection } from '@/components/cycle/log/LogSection';
import { Button, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { DISCHARGE_OPTIONS, FLOW_OPTIONS } from '@/content/cycle/logOptions';

import { Divider, Notice, TabCard, tabStyles } from './shared';
import type { FormTabProps } from './types';

type Props = FormTabProps & {
  daysLate: number | null;
  onOpenLateGuide: () => void;
  askPeriodStart: boolean;
  startingPeriod: boolean;
  periodStarted: boolean;
  onRecordPeriodStart: () => void;
};

export function PeriodTab({
  form,
  update,
  disabled,
  daysLate,
  onOpenLateGuide,
  askPeriodStart,
  startingPeriod,
  periodStarted,
  onRecordPeriodStart,
}: Props) {
  return (
    <TabCard>
      {daysLate != null ? (
        <Pressable onPress={onOpenLateGuide} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.85 }}>
          <Notice tone="warning" title={`Period ${daysLate} day${daysLate === 1 ? '' : 's'} late`}>
            <Body>Log a pregnancy test in the Tests tab if you’ve taken one, or tap to open the late period guide.</Body>
          </Notice>
        </Pressable>
      ) : null}

      <LogSection variant="plain" title="Flow" ios="drop.fill" android="water_drop" accent={C.period}>
        <LogChipGroup options={FLOW_OPTIONS} value={form.flow} onChange={(v) => update('flow', v)} accent={C.period} disabled={disabled} />
        {askPeriodStart ? (
          <Notice tone="period" title="Did your period start on this day?">
            <Body>Recording the start updates your calendar and predictions.</Body>
            <Button
              title={startingPeriod ? 'Recording…' : 'Yes, my period started'}
              loading={startingPeriod}
              onPress={onRecordPeriodStart}
            />
          </Notice>
        ) : null}
        {periodStarted ? <Text style={tabStyles.success}>Period start recorded. Predictions updated.</Text> : null}
      </LogSection>

      <Divider />

      <LogSection variant="plain" title="Vaginal discharge" ios="drop.halffull" android="invert_colors" accent={C.fertile}>
        <LogChipGroup
          options={DISCHARGE_OPTIONS}
          value={form.discharge}
          onChange={(v) => update('discharge', v)}
          accent={C.fertile}
          disabled={disabled}
        />
      </LogSection>
    </TabCard>
  );
}
