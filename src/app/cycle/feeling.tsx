/**
 * Daily "How are you feeling today?" check-in with AI expectations.
 * CLINICAL REVIEW REQUIRED — educational guidance only.
 */

import { format } from 'date-fns';

import { FeelingCheckInCard } from '@/components/cycle/FeelingCheckInCard';
import { CycleHeader, cycleStyles, ErrorText } from '@/components/cycle/CycleUI';
import { Badge, HeroBanner, LoadingState, Screen } from '@/components/ui';
import { PHASE_META } from '@/content/cycle/phases';
import { useCycleSnapshot } from '@/features/cycle/hooks';
import { keyToDisplayDate } from '@/lib/cycle/dates';

export default function FeelingScreen() {
  const { data: s, isLoading, error } = useCycleSnapshot();

  if (isLoading || !s) {
    return (
      <Screen>
        <CycleHeader title="How are you feeling?" />
        {error ? (
          <ErrorText message={error instanceof Error ? error.message : 'Could not load your cycle.'} />
        ) : (
          <LoadingState />
        )}
      </Screen>
    );
  }

  const { phase } = s;
  const phaseName = phase?.isLate ? 'Late period' : phase?.phase ? PHASE_META[phase.phase].name : null;
  const todayLog = s.recentDayLogs.find((l) => l.log_date === s.today) ?? null;

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="How are you feeling today?" />
      <HeroBanner
        eyebrow={format(keyToDisplayDate(s.today), 'EEEE, d MMMM')}
        title={phaseName ?? 'Daily check-in'}
        subtitle="Log how you feel and Nneka will tell you what to expect."
        icon={{ ios: 'face.smiling', android: 'mood' }}
      >
        {phase?.cycleDay ? <Badge onDark label={`Cycle day ${phase.cycleDay}`} /> : null}
        {todayLog ? <Badge onDark label="Logged today" icon={{ ios: 'checkmark', android: 'check' }} /> : null}
      </HeroBanner>
      <FeelingCheckInCard
        today={s.today}
        phaseName={phaseName}
        cycleDay={phase?.cycleDay ?? null}
        isLate={phase?.isLate ?? false}
        daysLate={phase?.daysLate ?? null}
        existingLog={todayLog}
        showHeader={false}
      />
    </Screen>
  );
}
