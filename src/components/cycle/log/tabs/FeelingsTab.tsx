import { LogChipGroup } from '@/components/cycle/log/LogChipGroup';
import { LogSection } from '@/components/cycle/log/LogSection';
import { ENERGY_OPTIONS, MOOD_OPTIONS, PAIN_OPTIONS, painBucket } from '@/content/cycle/logOptions';

import { Divider, TabCard } from './shared';
import type { FormTabProps } from './types';

export function FeelingsTab({ form, update, disabled }: FormTabProps) {
  return (
    <TabCard>
      <LogSection variant="plain" title="Mood" ios="face.smiling" android="mood">
        <LogChipGroup
          options={MOOD_OPTIONS}
          value={form.mood?.toString() ?? null}
          onChange={(v) => update('mood', v == null ? null : Number(v))}
          disabled={disabled}
        />
      </LogSection>

      <Divider />

      <LogSection variant="plain" title="Energy" ios="battery.75percent" android="battery_5_bar">
        <LogChipGroup
          options={ENERGY_OPTIONS}
          value={form.energy?.toString() ?? null}
          onChange={(v) => update('energy', v == null ? null : Number(v))}
          disabled={disabled}
        />
      </LogSection>

      <Divider />

      <LogSection variant="plain" title="Pain & cramps" ios="bolt.fill" android="bolt">
        <LogChipGroup
          options={PAIN_OPTIONS}
          value={painBucket(form.pain)}
          onChange={(v) => update('pain', v == null ? null : Number(v))}
          disabled={disabled}
        />
      </LogSection>
    </TabCard>
  );
}
