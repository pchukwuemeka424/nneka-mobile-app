import { addDays, format } from 'date-fns';

import { applyBudget } from '../budget';
import {
  birthPrepIncomplete,
  planAncVisits,
  planAppointments,
  planBabyCare,
  planBabyWeekly,
  planBirthPrep,
  planCheckIn,
  planKickCount,
  planLabourPrep,
  planOmugwo,
  planPostpartumMood,
  planPregnancyDaily,
  planPregnancyTimeline,
  planPregnancyWeekly,
  planWarmMessages,
} from '../planners';
import type { PlannedNotification } from '../types';

const NOW = new Date(2026, 11, 24, 12, 0, 0);
const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
/** Due date that puts NOW at exactly `weeks` + `days` of gestation. */
const eddAt = (weeks: number, days = 0) => ymd(addDays(NOW, 280 - (weeks * 7 + days)));

describe('planAppointments', () => {
  const base = {
    id: 'a1',
    title: 'ANC visit',
    scheduled_at: addDays(NOW, 2).toISOString(),
    status: 'scheduled',
    reminder_hours_before: [24, 3],
  };

  it('plans each lead time for scheduled visits', () => {
    const r = planAppointments({ appointments: [base], now: NOW });
    expect(r.map((n) => n.key)).toEqual([
      'appointment:a1:24',
      'appointment:a1:3',
      'appointment:a1:30m',
      'appointment:a1:10m',
    ]);
    expect(r[0].href).toBe('/care');
    expect(r[2].title).toBe('Visit in 30 minutes');
    expect(r[2].body).toContain('ANC visit on ');
    expect(r[3].title).toBe('Appointment in 10 minutes');
    expect(r[3].body).toContain('ANC visit on ');
  });

  it('skips cancelled and completed visits', () => {
    const r = planAppointments({
      appointments: [
        { ...base, id: 'c', status: 'cancelled' },
        { ...base, id: 'd', status: 'completed' },
      ],
      now: NOW,
    });
    expect(r).toEqual([]);
  });

  it('drops lead times already in the past', () => {
    const soon = { ...base, scheduled_at: new Date(NOW.getTime() + 5 * 3600_000).toISOString() };
    expect(planAppointments({ appointments: [soon], now: NOW }).map((n) => n.key)).toEqual([
      'appointment:a1:3',
      'appointment:a1:30m',
      'appointment:a1:10m',
    ]);
  });
});

describe('planBabyCare', () => {
  it('reminds 3 days before, the day before and morning of upcoming items only', () => {
    const r = planBabyCare({
      immunizations: [
        { id: 'i1', label: 'BCG', due_date: ymd(addDays(NOW, 3)), status: 'upcoming' },
        { id: 'i2', label: 'OPV', due_date: ymd(addDays(NOW, 3)), status: 'done' },
      ],
      visits: [{ id: 'v1', label: '6-week check', due_date: ymd(addDays(NOW, 5)), status: 'skipped' }],
      now: NOW,
    });
    expect(r.map((n) => n.key)).toEqual([
      'baby-care:i1:in-3-days',
      'baby-care:i1:tomorrow',
      'baby-care:i1:today',
    ]);
    expect([r[0].fireAt.getHours(), r[0].fireAt.getMinutes()]).toEqual([12, 30]);
    expect([r[1].fireAt.getHours(), r[1].fireAt.getMinutes()]).toEqual([18, 30]);
    expect([r[2].fireAt.getHours(), r[2].fireAt.getMinutes()]).toEqual([7, 30]);
    expect(r[2].href).toBe('/baby-care/immunizations');
    expect(r.every((n) => n.urgent)).toBe(true);
  });

  it('drops lead reminders that have already passed', () => {
    const r = planBabyCare({
      immunizations: [{ id: 'i1', label: 'BCG', due_date: ymd(addDays(NOW, 1)), status: 'upcoming' }],
      visits: [],
      now: NOW,
    });
    expect(r.map((n) => n.key)).toEqual(['baby-care:i1:tomorrow', 'baby-care:i1:today']);
  });
});

describe('planPregnancyWeekly', () => {
  it('plans a rolling window of upcoming weeks at 8am', () => {
    const r = planPregnancyWeekly({ estimatedDueDate: eddAt(20, 3), now: NOW });
    expect(r.map((n) => n.key)).toEqual([
      'pregnancy-weekly:21',
      'pregnancy-weekly:22',
      'pregnancy-weekly:23',
      'pregnancy-weekly:24',
    ]);
    expect(ymd(r[0].fireAt)).toBe(ymd(addDays(NOW, 4)));
    expect(r[0].fireAt.getHours()).toBe(8);
  });

  it('stops at week 42', () => {
    const r = planPregnancyWeekly({ estimatedDueDate: eddAt(40), now: NOW });
    expect(r.map((n) => n.key)).toEqual(['pregnancy-weekly:41', 'pregnancy-weekly:42']);
  });
});

describe('planPregnancyDaily', () => {
  it('plans one 8am "what to expect" per day, starting tomorrow when 8am has passed', () => {
    const r = planPregnancyDaily({ estimatedDueDate: eddAt(20, 3), now: NOW });
    expect(r).toHaveLength(6);
    expect(ymd(r[0].fireAt)).toBe(ymd(addDays(NOW, 1)));
    expect(r[0].fireAt.getHours()).toBe(8);
    expect(r[0].body.length).toBeGreaterThan(0);
  });

  it('merges the weekly welcome into the week-start day', () => {
    const r = planPregnancyDaily({ estimatedDueDate: eddAt(20, 3), now: NOW });
    const weekStart = r.find((n) => n.key === `pregnancy-daily:${21 * 7}`);
    expect(weekStart?.title).toBe('Welcome to week 21');
    expect(ymd(weekStart!.fireAt)).toBe(ymd(addDays(NOW, 4)));
    expect(r.filter((n) => n.title.startsWith('Welcome'))).toHaveLength(1);
  });

  it('stops after 42 weeks', () => {
    expect(planPregnancyDaily({ estimatedDueDate: eddAt(42), now: NOW })).toEqual([]);
  });
});

describe('planKickCount', () => {
  it('plans nothing before week 28', () => {
    expect(
      planKickCount({ estimatedDueDate: eddAt(20), lastKickSessionAt: null, now: NOW })
    ).toEqual([]);
  });

  it('starts on the first day of week 28 at 3pm', () => {
    const r = planKickCount({ estimatedDueDate: eddAt(27, 5), lastKickSessionAt: null, now: NOW });
    expect(ymd(r[0].fireAt)).toBe(ymd(addDays(NOW, 2)));
    expect(r[0].fireAt.getHours()).toBe(15);
    expect(r[0].href).toBe('/journey/kicks');
  });

  it('skips today after a kick session today', () => {
    const before = planKickCount({ estimatedDueDate: eddAt(30), lastKickSessionAt: null, now: NOW });
    expect(ymd(before[0].fireAt)).toBe(ymd(NOW));
    const after = planKickCount({
      estimatedDueDate: eddAt(30),
      lastKickSessionAt: NOW.toISOString(),
      now: NOW,
    });
    expect(ymd(after[0].fireAt)).toBe(ymd(addDays(NOW, 1)));
  });
});

describe('planLabourPrep', () => {
  it('plans nothing before week 36', () => {
    expect(planLabourPrep({ estimatedDueDate: eddAt(30), now: NOW })).toEqual([]);
  });

  it('repeats every 3 days from week 36 with rotating messages', () => {
    const r = planLabourPrep({ estimatedDueDate: eddAt(36), now: NOW });
    expect(r.map((n) => ymd(n.fireAt))).toEqual([0, 3, 6, 9, 12].map((d) => ymd(addDays(NOW, d))));
    expect(r[0].fireAt.getHours()).toBe(16);
    expect(new Set(r.slice(0, 4).map((n) => n.title)).size).toBe(4);
    expect(r[0].href).toBe('/journey/contractions');
  });
});

describe('planAncVisits', () => {
  it('nudges a few days before the next contact weeks within 60 days', () => {
    const r = planAncVisits({ estimatedDueDate: eddAt(18), now: NOW });
    expect(r.map((n) => n.key)).toEqual(['anc:20', 'anc:26']);
    expect(ymd(r[0].fireAt)).toBe(ymd(addDays(NOW, 14 - 3)));
    expect(r[0].href).toBe('/anc/followup-2');
  });

  it('uses the third-trimester pack late in pregnancy', () => {
    const r = planAncVisits({ estimatedDueDate: eddAt(33), now: NOW });
    expect(r[0]).toMatchObject({ key: 'anc:34', href: '/anc/third-trimester' });
  });
});

describe('birth prep', () => {
  const done = [{ id: 'x', label: 'x', done: true }];

  it('treats a missing plan, unchecked items or no money as incomplete', () => {
    expect(birthPrepIncomplete({ hasPlan: false, bag: done, docs: done, moneyReady: true })).toBe(true);
    expect(
      birthPrepIncomplete({ hasPlan: true, bag: [{ ...done[0], done: false }], docs: done, moneyReady: true })
    ).toBe(true);
    expect(birthPrepIncomplete({ hasPlan: true, bag: done, docs: done, moneyReady: false })).toBe(true);
    expect(birthPrepIncomplete({ hasPlan: true, bag: done, docs: done, moneyReady: true })).toBe(false);
  });

  it('starts at week 32 and repeats weekly', () => {
    const r = planBirthPrep({ estimatedDueDate: eddAt(30), incomplete: true, now: NOW });
    expect(ymd(r[0].fireAt)).toBe(ymd(addDays(NOW, 14)));
    expect(ymd(r[1].fireAt)).toBe(ymd(addDays(NOW, 21)));
  });

  it('plans nothing once the plan is complete', () => {
    expect(planBirthPrep({ estimatedDueDate: eddAt(34), incomplete: false, now: NOW })).toEqual([]);
  });

  it('does not go past the due date', () => {
    const r = planBirthPrep({ estimatedDueDate: eddAt(39), incomplete: true, now: NOW });
    expect(r.every((n) => n.fireAt <= addDays(NOW, 7))).toBe(true);
  });
});

describe('planCheckIn', () => {
  it('includes tonight when there is no check-in today', () => {
    const r = planCheckIn({ lastCheckInAt: addDays(NOW, -1).toISOString(), now: NOW });
    expect(r).toHaveLength(7);
    expect(ymd(r[0].fireAt)).toBe(ymd(NOW));
    expect(r[0].fireAt.getHours()).toBe(19);
  });

  it('skips today after a check-in today', () => {
    const r = planCheckIn({ lastCheckInAt: NOW.toISOString(), now: NOW });
    expect(ymd(r[0].fireAt)).toBe(ymd(addDays(NOW, 1)));
    expect(r).toHaveLength(6);
  });
});

describe('planOmugwo', () => {
  it('skips completed days', () => {
    const r = planOmugwo({ startDate: ymd(addDays(NOW, -2)), completedDays: [4], now: NOW, daysAhead: 4 });
    // NOW is day 3; 8am today has passed.
    expect(r.map((n) => n.key)).toEqual(['omugwo:5', 'omugwo:6']);
  });

  it('uses the day content in the notification', () => {
    const r = planOmugwo({ startDate: ymd(addDays(NOW, 1)), completedDays: [], now: NOW, daysAhead: 2 });
    expect(r[0].key).toBe('omugwo:1');
    expect(r[0].title).toBe('Omugwo day 1: Welcome home — rest first');
    expect(r[0].body).toContain('Prioritise rest');
    expect([r[0].fireAt.getHours(), r[0].fireAt.getMinutes()]).toEqual([8, 30]);
  });

  it('stops after the last Omugwo day', () => {
    const r = planOmugwo({ startDate: ymd(addDays(NOW, -38)), completedDays: [], now: NOW });
    expect(r.map((n) => n.key)).toEqual(['omugwo:40']);
  });
});

describe('planPostpartumMood', () => {
  it('plans every 3 days after the last log', () => {
    const r = planPostpartumMood({
      birthDate: ymd(addDays(NOW, -10)),
      lastLogAt: addDays(NOW, -1).toISOString(),
      now: NOW,
    });
    expect(r.map((n) => ymd(n.fireAt))).toEqual(
      [2, 5, 8, 11, 14].map((d) => ymd(addDays(NOW, d)))
    );
  });

  it('nudges today when a check is overdue', () => {
    const r = planPostpartumMood({ birthDate: ymd(addDays(NOW, -10)), lastLogAt: null, now: NOW });
    expect(ymd(r[0].fireAt)).toBe(ymd(NOW));
    expect(r[0].fireAt.getHours()).toBe(18);
  });

  it('stops after the postpartum window', () => {
    expect(
      planPostpartumMood({ birthDate: ymd(addDays(NOW, -60)), lastLogAt: null, now: NOW })
    ).toEqual([]);
  });
});

describe('applyBudget', () => {
  const n = (kind: PlannedNotification['kind'], key: string, days: number): PlannedNotification => ({
    key,
    kind,
    fireAt: addDays(NOW, days),
    title: key,
    body: key,
    href: '/',
  });

  it('keeps higher-priority kinds first and soonest within a kind', () => {
    const out = applyBudget(
      {
        'check-in': [n('check-in', 'c1', 0), n('check-in', 'c2', 1)],
        appointment: [n('appointment', 'a1', 5)],
        anc: [n('anc', 'n1', 3)],
      },
      3
    );
    expect(out.appointment?.map((x) => x.key)).toEqual(['a1']);
    expect(out.anc?.map((x) => x.key)).toEqual(['n1']);
    expect(out['check-in']?.map((x) => x.key)).toEqual(['c1']);
  });

  it('keeps kinds that lost their whole budget so they get cleared', () => {
    const out = applyBudget({ 'pregnancy-weekly': [n('pregnancy-weekly', 'w', 1)] }, 0);
    expect(out['pregnancy-weekly']).toEqual([]);
  });
});

describe('planWarmMessages', () => {
  it('plans daily warm encouraging messages up to the due date', () => {
    const r = planWarmMessages({ estimatedDueDate: eddAt(20, 0), now: NOW, daysAhead: 5 });
    expect(r).toHaveLength(5);
    expect(r[0]!.kind).toBe('warm-message');
    expect(r[0]!.href).toBe('/(tabs)/pregnancy');
  });
});

describe('planPregnancyTimeline', () => {
  it('plans upcoming trimester and milestone reminders only', () => {
    const r = planPregnancyTimeline({ estimatedDueDate: eddAt(22, 0), now: NOW });
    expect(r.map((x) => x.key)).toEqual([
      'pregnancy-timeline:28',
      'pregnancy-timeline:36',
      'pregnancy-timeline:37',
      'pregnancy-timeline:40',
    ]);
    expect(r[0]!.href).toBe('/pregnancy/weeks');
  });
});

describe('planBabyWeekly', () => {
  it('plans weekly baby development updates linking to /baby-care/week/[week]', () => {
    const birthDate = ymd(addDays(NOW, -10)); // 10 days old -> week 2
    const r = planBabyWeekly({ birthDate, now: NOW, weeksAhead: 4 });
    expect(r.map((x) => x.key)).toEqual(['baby-weekly:3', 'baby-weekly:4', 'baby-weekly:5']);
    expect(r[0]!.href).toBe('/baby-care/week/3');
  });
});
