import { StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { format } from 'date-fns';

import { Body } from '@/components/cycle/CycleUI';
import { LogSection } from '@/components/cycle/log/LogSection';
import { Button, Text, TextInput } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import type { FeelingInsightResponse } from '@/features/cycle/api';
import { keyToDisplayDate } from '@/lib/cycle/dates';

import { Bullet, Notice, TabCard, tabStyles } from './shared';
import type { FormTabProps } from './types';

type Props = FormTabProps & {
  date: string;
  aiResult: FeelingInsightResponse | null;
  aiLoading: boolean;
  onGetTips: () => void;
  canDelete: boolean;
  onDelete: () => void;
};

export function NotesTab({ form, update, disabled, date, aiResult, aiLoading, onGetTips, canDelete, onDelete }: Props) {
  return (
    <View style={styles.stack}>
      <TabCard>
        <LogSection variant="plain" title="Notes" ios="square.and.pencil" android="edit_note">
          <TextInput
            value={form.notes}
            onChangeText={(v) => update('notes', v)}
            placeholder="Anything else about today?"
            multiline
            maxLength={2000}
            editable={!disabled}
          />
        </LogSection>
      </TabCard>

      {!disabled ? (
        <View style={styles.aiCard}>
          <View style={styles.aiHead}>
            <SymbolView name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }} tintColor={C.burgundy} size={15} />
            <Text style={styles.aiTitle}>What to expect · {format(keyToDisplayDate(date), 'EEE, d MMM')}</Text>
          </View>
          {aiResult ? (
            <>
              <Text style={styles.aiSummary}>{aiResult.summary}</Text>
              {aiResult.whatToExpect.length ? (
                <View style={tabStyles.group}>
                  <Text style={styles.aiLabel}>What to expect</Text>
                  {aiResult.whatToExpect.map((item) => (
                    <Bullet key={item} text={item} />
                  ))}
                </View>
              ) : null}
              {aiResult.tips.length ? (
                <View style={tabStyles.group}>
                  <Text style={styles.aiLabel}>Tips for today</Text>
                  {aiResult.tips.map((tip) => (
                    <Bullet key={tip} text={tip} />
                  ))}
                </View>
              ) : null}
              {aiResult.seekCareNote ? (
                <Notice tone="warning">
                  <Text style={[tabStyles.riskBody, { color: C.warning, fontWeight: '600' }]}>{aiResult.seekCareNote}</Text>
                </Notice>
              ) : null}
              <Text style={styles.aiDisclaimer}>{aiResult.disclaimer}</Text>
            </>
          ) : (
            <Body>Get personalised tips based on what you logged. Your “Today for you” cards update automatically.</Body>
          )}
          <Button
            title={aiLoading ? 'Thinking…' : aiResult ? 'Refresh tips' : 'Get personalised tips'}
            variant="outline"
            loading={aiLoading}
            onPress={onGetTips}
          />
        </View>
      ) : null}

      {canDelete ? <Button title="Delete this day’s log" variant="ghost" onPress={onDelete} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  aiCard: {
    backgroundColor: C.plumSoft,
    borderRadius: 20,
    borderLeftWidth: 3,
    borderLeftColor: C.burgundy,
    padding: 14,
    gap: 10,
  },
  aiHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  aiTitle: { fontSize: 13, lineHeight: 17, fontWeight: '800', color: C.burgundy },
  aiSummary: { fontSize: 13, lineHeight: 19, color: C.ink },
  aiLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: C.muted,
  },
  aiDisclaimer: { fontSize: 11, lineHeight: 15, color: C.muted },
});
