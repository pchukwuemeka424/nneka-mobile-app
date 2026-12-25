import { differenceInCalendarDays, parseISO, isValid } from 'date-fns';

import { lmpFromEdd, trimesterFromWeeks } from '@/lib/pregnancy/calculations';
import type { Appointment } from '@/types/database';

export type RoadmapNodeStatus = 'completed' | 'missed' | 'current' | 'upcoming';

export type RoadmapNodeKind = 'visit' | 'scan' | 'milestone';

export type RoadmapNode = {
  id: string;
  trimester: 1 | 2 | 3;
  month: number;
  weekNumber: number;
  title: string;
  subtitle: string;
  kind: RoadmapNodeKind;
  status: RoadmapNodeStatus;
  href: string;
  actionLabel: string;
  appointment?: Appointment;
};

export type JourneyRoadmap = {
  nodes: RoadmapNode[];
  completedCount: number;
  upcomingCount: number;
  missedCount: number;
  missedAppointments: Appointment[];
};

type MilestoneTemplate = {
  id: string;
  trimester: 1 | 2 | 3;
  month: number;
  weekNumber: number;
  title: string;
  subtitle: string;
  kind: RoadmapNodeKind;
  href: string;
  actionLabel: string;
};

const MILESTONE_TEMPLATES: MilestoneTemplate[] = [
  {
    id: 'm1-booking',
    trimester: 1,
    month: 2,
    weekNumber: 8,
    title: 'First antenatal visit',
    subtitle: 'Confirm pregnancy, blood tests, and folic acid.',
    kind: 'visit',
    href: '/anc/booking',
    actionLabel: 'Visit guide',
  },
  {
    id: 'm3-dating-scan',
    trimester: 1,
    month: 3,
    weekNumber: 12,
    title: 'Early dating scan',
    subtitle: 'Confirm your due date and check baby heartbeat.',
    kind: 'scan',
    href: '/pregnancy/week/12',
    actionLabel: 'Week 12',
  },
  {
    id: 'm4-iptp-1',
    trimester: 2,
    month: 4,
    weekNumber: 16,
    title: 'Malaria prevention (IPTp)',
    subtitle: 'Ask your clinic when to start preventive doses.',
    kind: 'milestone',
    href: '/anc/followup-2',
    actionLabel: 'Visit guide',
  },
  {
    id: 'm5-anomaly-scan',
    trimester: 2,
    month: 5,
    weekNumber: 20,
    title: 'Mid-pregnancy scan',
    subtitle: 'Halfway milestone — check baby growth and movement.',
    kind: 'scan',
    href: '/pregnancy/week/20',
    actionLabel: 'Week 20',
  },
  {
    id: 'm6-followup',
    trimester: 2,
    month: 6,
    weekNumber: 24,
    title: 'Mid-pregnancy checkup',
    subtitle: 'Blood pressure, urine, and iron levels check.',
    kind: 'visit',
    href: '/anc/followup-2',
    actionLabel: 'Visit guide',
  },
  {
    id: 'm7-third-tri',
    trimester: 3,
    month: 7,
    weekNumber: 28,
    title: '3rd trimester visits begin',
    subtitle: 'More frequent checks for blood pressure and baby growth.',
    kind: 'visit',
    href: '/anc/third-trimester',
    actionLabel: 'Visit guide',
  },
  {
    id: 'm8-birth-plan',
    trimester: 3,
    month: 8,
    weekNumber: 32,
    title: 'Birth plan & hospital bag',
    subtitle: 'Confirm your hospital, transport, escort, and bag.',
    kind: 'milestone',
    href: '/birth-prep',
    actionLabel: 'Birth plan',
  },
  {
    id: 'm9-ready',
    trimester: 3,
    month: 9,
    weekNumber: 38,
    title: 'Full term & delivery window',
    subtitle: 'Watch for labour signs and record birth when baby arrives.',
    kind: 'milestone',
    href: '/baby-care',
    actionLabel: 'Baby care',
  },
];

function weekForAppointment(
  scheduledAt: string,
  estimatedDueDate: string | null | undefined,
  fallbackWeek: number
): number {
  if (!estimatedDueDate) return fallbackWeek;
  const lmp = lmpFromEdd(estimatedDueDate);
  const apptDate = parseISO(scheduledAt);
  if (!lmp || !isValid(apptDate)) return fallbackWeek;
  const days = differenceInCalendarDays(apptDate, lmp);
  return Math.max(1, Math.min(42, Math.floor(days / 7) + 1));
}

export function buildJourneyRoadmap(input: {
  currentWeek: number;
  estimatedDueDate?: string | null;
  appointments: Appointment[];
  now?: Date;
}): JourneyRoadmap {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const currentWeek = Math.max(1, Math.min(42, input.currentWeek));

  const activeAppointments = input.appointments.filter((a) => a.status !== 'cancelled');

  const missedAppointments: Appointment[] = [];
  let completedCount = 0;
  let upcomingCount = 0;

  const appointmentNodes: RoadmapNode[] = activeAppointments.map((appt) => {
    const apptMs = new Date(appt.scheduled_at).getTime();
    let status: RoadmapNodeStatus;
    if (appt.status === 'completed') {
      status = 'completed';
      completedCount += 1;
    } else if (apptMs < nowMs) {
      status = 'missed';
      missedAppointments.push(appt);
    } else {
      status = 'upcoming';
      upcomingCount += 1;
    }

    const weekNumber = weekForAppointment(
      appt.scheduled_at,
      input.estimatedDueDate,
      currentWeek
    );
    const trimester = trimesterFromWeeks(weekNumber);
    const month = Math.max(1, Math.min(9, Math.ceil(weekNumber / 4.5)));

    return {
      id: `appt-${appt.id}`,
      trimester,
      month,
      weekNumber,
      title: appt.title,
      subtitle: appt.location?.trim() ? appt.location : 'Your booked visit',
      kind: 'visit',
      status,
      href: '/(tabs)/care',
      actionLabel: status === 'missed' ? 'Mark attended' : 'Open Visits',
      appointment: appt,
    };
  });

  const milestoneNodes: RoadmapNode[] = MILESTONE_TEMPLATES.map((tpl) => {
    let status: RoadmapNodeStatus = 'upcoming';
    if (currentWeek > tpl.weekNumber + 1) {
      status = 'completed';
    } else if (Math.abs(currentWeek - tpl.weekNumber) <= 1) {
      status = 'current';
    }
    return {
      ...tpl,
      status,
    };
  });

  const nodes = [...milestoneNodes, ...appointmentNodes].sort((a, b) => {
    if (a.weekNumber !== b.weekNumber) return a.weekNumber - b.weekNumber;
    // Put real appointments before generic milestones in the same week
    if (a.appointment && !b.appointment) return -1;
    if (!a.appointment && b.appointment) return 1;
    return 0;
  });

  return {
    nodes,
    completedCount,
    upcomingCount,
    missedCount: missedAppointments.length,
    missedAppointments,
  };
}
