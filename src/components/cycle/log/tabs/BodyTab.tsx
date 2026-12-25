import { LogSection } from '@/components/cycle/log/LogSection';
import { NumberField } from '@/components/cycle/log/NumberField';
import { StepperField } from '@/components/cycle/log/StepperField';

import { Divider, TabCard } from './shared';
import type { FormTabProps } from './types';

export function BodyTab({ form, update, disabled }: FormTabProps) {
  return (
    <TabCard>
      <LogSection variant="plain" title="Sleep & water" ios="bed.double" android="bedtime">
        <StepperField label="Sleep" value={form.sleepHours} onChange={(v) => update('sleepHours', v)} step={0.5} min={0} max={24} start={7} unit="h" disabled={disabled} />
        <StepperField label="Water" value={form.waterGlasses} onChange={(v) => update('waterGlasses', v)} step={1} min={0} max={40} start={1} unit="glasses" disabled={disabled} />
      </LogSection>

      <Divider />

      <LogSection variant="plain" title="Measurements" ios="scalemass" android="monitor_weight">
        <NumberField label="Weight" unit="kg" value={form.weightKg} onChange={(v) => update('weightKg', v)} min={20} max={400} placeholder="e.g. 62.5" disabled={disabled} />
        <NumberField label="Basal temperature" unit="°C" value={form.bbtCelsius} onChange={(v) => update('bbtCelsius', v)} min={34} max={42} placeholder="e.g. 36.5" disabled={disabled} />
      </LogSection>
    </TabCard>
  );
}
