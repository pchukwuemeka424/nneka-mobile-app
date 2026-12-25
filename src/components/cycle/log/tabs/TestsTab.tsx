import { Body } from '@/components/cycle/CycleUI';
import { LogChipGroup } from '@/components/cycle/log/LogChipGroup';
import { LogSection } from '@/components/cycle/log/LogSection';
import { Button } from '@/components/ui';
import { OVULATION_TEST_OPTIONS, PREGNANCY_TEST_OPTIONS } from '@/content/cycle/logOptions';

import { Divider, Notice, PREGNANCY_ACCENT, TabCard } from './shared';
import type { FormTabProps } from './types';

type Props = FormTabProps & { onStartPregnancy: () => void };

export function TestsTab({ form, update, disabled, onStartPregnancy }: Props) {
  const positive = form.pregnancyTest === 'positive' || form.pregnancyTest === 'faint_line';
  return (
    <TabCard>
      <LogSection variant="plain" title="Pregnancy test" ios="cross.vial" android="science" accent={PREGNANCY_ACCENT}>
        <LogChipGroup
          options={PREGNANCY_TEST_OPTIONS}
          value={form.pregnancyTest}
          onChange={(v) => update('pregnancyTest', v)}
          accent={PREGNANCY_ACCENT}
          disabled={disabled}
        />
        {positive ? (
          <Notice tone="pregnancy" title="Possible pregnancy">
            <Body>
              Even a faint line usually means pregnancy. Book a visit with a clinician or antenatal clinic to confirm. Seek urgent care for severe one-sided pain, heavy bleeding or fainting.
            </Body>
            <Button title="Start pregnancy journey" variant="outline" onPress={onStartPregnancy} />
          </Notice>
        ) : null}
      </LogSection>

      <Divider />

      <LogSection variant="plain" title="Ovulation test" ios="circle.dotted" android="egg" accent={PREGNANCY_ACCENT}>
        <LogChipGroup
          options={OVULATION_TEST_OPTIONS}
          value={form.ovulationTest}
          onChange={(v) => update('ovulationTest', v)}
          accent={PREGNANCY_ACCENT}
          disabled={disabled}
        />
      </LogSection>
    </TabCard>
  );
}
