/**
 * Kick-count helpers ("count to 10").
 * Educational awareness tool only — CLINICAL REVIEW REQUIRED. Any clear
 * reduction in a baby's usual movements should be checked the same day,
 * whatever a count shows.
 */

export const KICK_GOAL = 10;
export const KICK_WINDOW_MS = 2 * 60 * 60 * 1000;

export type KickOutcome = 'goal_met' | 'reduced' | 'in_progress';

export function kickOutcome(kickCount: number, elapsedMs: number): KickOutcome {
  if (kickCount >= KICK_GOAL) return 'goal_met';
  if (elapsedMs >= KICK_WINDOW_MS) return 'reduced';
  return 'in_progress';
}

export function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = m.toString().padStart(2, '0');
  const ss = s.toString().padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function minutesBetween(startIso: string, endIso: string): number {
  return Math.max(0, Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60000));
}

export function formatDurationBetween(startIso: string, endIso: string): string {
  const totalSec = Math.max(1, Math.round((Date.parse(endIso) - Date.parse(startIso)) / 1000));
  if (totalSec < 60) return `${totalSec} sec`;
  const mins = Math.round(totalSec / 60);
  return `${mins} min`;
}
