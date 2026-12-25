import { View } from 'react-native';

import { LogDisclosure } from '@/components/cycle/log/LogDisclosure';
import { SymptomPicker } from '@/components/cycle/Pickers';
import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { CYCLE_SYMPTOMS, RED_FLAG_SYMPTOMS, SYMPTOM_GROUPS } from '@/content/cycle/symptoms';

import { TabCard, tabStyles } from './shared';
import type { DayLogForm, UpdateForm } from './types';

type Props = { form: DayLogForm; update: UpdateForm };

export function SymptomsTab({ form, update }: Props) {
  const hasRedFlag = RED_FLAG_SYMPTOMS.some((s) => form.symptoms[s.code]);
  const onChange = (v: Record<string, number>) => update('symptoms', v);

  return (
    <TabCard>
      <Text style={tabStyles.hint}>Tap again to increase: mild, moderate, severe.</Text>

      {SYMPTOM_GROUPS.map((g) => (
        <View key={g.category} style={tabStyles.group}>
          <Text style={tabStyles.label}>{g.title}</Text>
          <SymptomPicker
            symptoms={CYCLE_SYMPTOMS.filter((x) => x.pms && x.category === g.category)}
            value={form.symptoms}
            onChange={onChange}
          />
        </View>
      ))}

      <LogDisclosure
        title="Something feels wrong?"
        subtitle="Log warning signs so we can show the right guidance."
        accent={C.danger}
        defaultOpen={hasRedFlag}
      >
        <SymptomPicker symptoms={RED_FLAG_SYMPTOMS} value={form.symptoms} onChange={onChange} />
      </LogDisclosure>
    </TabCard>
  );
}
