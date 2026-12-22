import { toDay, toIso, weekday } from './dates';
import type { Assessment, Profile, Settings } from './model';
import { scoreSchedule, type Score } from './score';

export interface Move {
  id: string;
  from: string;
  to: string;
}

export interface Plan {
  moves: Move[];
  assessments: Assessment[];
  score: Score;
}

export interface OptimizeInput {
  assessments: Assessment[];
  profiles: Profile[];
  settings: Settings;
  /** Assessments the instructor said cannot move. */
  locked?: ReadonlySet<string>;
  maxMoves?: number;
  /** How many partial plans survive each round. Higher is slower but more thorough. */
  beamWidth?: number;
}

/** First and last day of the schedule. Moves never leave this range. */
export function scheduleRange(assessments: Assessment[]): { first: number; last: number } {
  const days = assessments.map((a) => toDay(a.date));
  return { first: Math.min(...days), last: Math.max(...days) };
}

export function candidateDates(
  assessment: Assessment,
  range: { first: number; last: number },
  settings: Settings,
): string[] {
  const origin = toDay(assessment.date);
  const first = assessment.earliest
    ? Math.max(range.first, toDay(assessment.earliest))
    : range.first;
  const dates: string[] = [];
  for (let day = origin - settings.maxShift; day <= origin + settings.maxShift; day++) {
    if (day === origin || day < first || day > range.last) continue;
    if (assessment.meetingDays.includes(weekday(day))) dates.push(toIso(day));
  }
  return dates;
}

export const moveAssessment = (assessments: Assessment[], id: string, date: string): Assessment[] =>
  assessments.map((a) => (a.id === id ? { ...a, date } : a));

/**
 * Beam search over sets of moves.
 *
 * plans[k] is the best plan found with k moves; plans[0] is the schedule as given.
 * The list ends once one more move stops helping. A plan is rejected if it gives any
 * student more clashes than they started with, so nobody pays for someone else's fix.
 */
export function optimize({
  assessments,
  profiles,
  settings,
  locked = new Set(),
  maxMoves = 5,
  beamWidth = 12,
}: OptimizeInput): Plan[] {
  const start: Plan = {
    moves: [],
    assessments,
    score: scoreSchedule(assessments, profiles, settings),
  };
  if (assessments.length === 0) return [start];

  const range = scheduleRange(assessments);
  const options = assessments
    .filter((a) => !locked.has(a.id))
    .map((a) => ({ id: a.id, from: a.date, dates: candidateDates(a, range, settings) }));

  const plans = [start];
  let beam = [start];

  for (let depth = 1; depth <= maxMoves; depth++) {
    const next = new Map<string, Plan>();

    for (const plan of beam) {
      for (const { id, from, dates } of options) {
        if (plan.moves.some((m) => m.id === id)) continue;
        for (const to of dates) {
          const moves = [...plan.moves, { id, from, to }];
          // The same moves in a different order are the same plan.
          const key = JSON.stringify(moves.map((m) => [m.id, m.to]).sort());
          if (next.has(key)) continue;

          const moved = moveAssessment(plan.assessments, id, to);
          const score = scoreSchedule(moved, profiles, settings);
          const hurtsSomeone = score.profileClashes.some((c, i) => c > start.score.profileClashes[i]);
          if (!hurtsSomeone) next.set(key, { moves, assessments: moved, score });
        }
      }
    }

    beam = [...next.values()].sort((a, b) => a.score.cost - b.score.cost).slice(0, beamWidth);
    if (beam.length === 0 || beam[0].score.cost >= plans[depth - 1].score.cost - 1e-9) break;
    plans.push(beam[0]);
  }

  return plans;
}
