import { addDays, format, setHours, setMinutes, startOfDay } from 'date-fns';

import { staggerByDay } from '../stagger';
import type { PlannedNotification, ReminderKind } from '../types';

const NOW = new Date(2026, 11, 24, 6, 0, 0);
const TOMORROW = addDays(startOfDay(NOW), 1);
const hm = (d: Date) => format(d, 'HH:mm');

const n = (
  kind: ReminderKind,
  key: string,
  time: string,
  extra: Partial<PlannedNotification> = {}
): PlannedNotification => {
  const [h, m] = time.split(':').map(Number);
  return {
    key,
    kind,
    fireAt: setMinutes(setHours(TOMORROW, h!), m!),
    title: key,
    body: key,
    href: '/',
    ...extra,
  };
};

const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();

describe('staggerByDay', () => {
  it('keeps non-urgent notifications at least 45 minutes apart', () => {
    const out = staggerByDay(
      {
        'pregnancy-daily': [n('pregnancy-daily', 'p', '08:00')],
        omugwo: [n('omugwo', 'o', '08:00')],
        anc: [n('anc', 'a', '08:30')],
      },
      { now: NOW }
    );
    const times = Object.values(out)
      .flat()
      .map((x) => minutes(x!.fireAt))
      .sort((a, b) => a - b);
    expect(times).toHaveLength(3);
    for (let i = 1; i < times.length; i += 1) {
      expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(45);
    }
    // Higher priority keeps its slot.
    expect(hm(out.anc![0]!.fireAt)).toBe('08:30');
  });

  it('caps non-urgent notifications per day, dropping the lowest priority', () => {
    const out = staggerByDay(
      {
        anc: [n('anc', 'a', '09:00')],
        'kick-count': [n('kick-count', 'k', '15:00')],
        omugwo: [n('omugwo', 'o', '08:30')],
        'birth-prep': [n('birth-prep', 'b', '10:00')],
        'check-in': [n('check-in', 'c', '19:00')],
      },
      { now: NOW }
    );
    expect(out['check-in']).toEqual([]);
    expect(Object.values(out).flat()).toHaveLength(4);
  });

  it('never moves or drops urgent notifications', () => {
    const urgent = [1, 2, 3, 4, 5, 6].map((i) =>
      n('baby-care', `u${i}`, '07:30', { urgent: true })
    );
    const out = staggerByDay(
      { 'baby-care': urgent, 'pregnancy-daily': [n('pregnancy-daily', 'p', '07:30')] },
      { now: NOW }
    );
    expect(out['baby-care']).toHaveLength(6);
    expect(out['baby-care']!.every((x) => hm(x.fireAt) === '07:30')).toBe(true);
    expect(hm(out['pregnancy-daily']![0]!.fireAt)).toBe('08:15');
  });

  it('avoids reserved cycle times and quiet hours', () => {
    const out = staggerByDay(
      {
        'pregnancy-daily': [n('pregnancy-daily', 'p', '08:00')],
        'kick-count': [n('kick-count', 'k', '06:30')],
      },
      { now: NOW, reservedTimes: ['08:00'], quietHoursStart: '22:00', quietHoursEnd: '07:00' }
    );
    expect(hm(out['pregnancy-daily']![0]!.fireAt)).toBe('08:45');
    expect(hm(out['kick-count']![0]!.fireAt)).toBe('07:00');
  });

  it('moves earlier instead of past the latest time', () => {
    const out = staggerByDay(
      {
        'postpartum-mood': [n('postpartum-mood', 'm', '20:30')],
        'check-in': [n('check-in', 'c', '20:30')],
      },
      { now: NOW }
    );
    expect(hm(out['postpartum-mood']![0]!.fireAt)).toBe('20:30');
    expect(hm(out['check-in']![0]!.fireAt)).toBe('19:45');
  });
});
