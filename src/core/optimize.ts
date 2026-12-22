import { toDay, toIso, weekday } from './dates';
import type { Exam, Profile, Settings } from './model';
import { scoreSchedule, type Score } from './score';

export interface Move {
  id: string;
  from: string;
  to: string;
}

export interface Plan {
  moves: Move[];
  exams: Exam[];
  score: Score;
  /** The schedule's cost plus the extra cost of new clashes. Lower is better. */
  cost: number;
}

export interface OptimizeInput {
  exams: Exam[];
  profiles: Profile[];
  settings: Settings;
  /** Every date an exam may be held on. */
  examDays: string[];
  /** Exams that cannot move, for example because a room is booked. */
  locked?: ReadonlySet<string>;
  /** Reject any plan that gives a student more clashes than before. */
  noNewClashes?: boolean;
  maxMoves?: number;
  /** How many partial plans survive each round. Higher is slower but more thorough. */
  beamWidth?: number;
}

/**
 * The exam period: every date from the first exam to the last, skipping weekdays
 * that hold no exam at all. That leaves out the weekend wherever the university is.
 */
export function examPeriod(exams: Exam[]): string[] {
  const days = exams.map((e) => toDay(e.date));
  const weekdays = new Set(days.map(weekday));
  const period: string[] = [];
  for (let day = Math.min(...days); day <= Math.max(...days); day++) {
    if (weekdays.has(weekday(day))) period.push(toIso(day));
  }
  return period;
}

/** ISO dates sort correctly as text, so they can be compared directly. */
export const candidateDates = (exam: Exam, examDays: string[]): string[] =>
  examDays.filter((date) => date !== exam.date && (!exam.earliest || date >= exam.earliest));

export const moveExam = (exams: Exam[], id: string, date: string): Exam[] =>
  exams.map((a) => (a.id === id ? { ...a, date } : a));

/** Clashes students have now but did not have before, and how many students have them. */
export function newClashes(before: Score, after: Score, profiles: Profile[]) {
  let clashes = 0;
  let students = 0;
  profiles.forEach((profile, i) => {
    const added = after.profileClashes[i] - before.profileClashes[i];
    if (added <= 0) return;
    clashes += added * profile.count;
    students += profile.count;
  });
  return { clashes, students };
}

/**
 * Beam search over sets of moves.
 *
 * plans[k] is the best plan found with k moves; plans[0] is the schedule as given.
 * The list ends once one more move stops helping. Giving a student a clash they did not
 * have costs extra, and noNewClashes forbids it.
 */
export function optimize({
  exams,
  profiles,
  settings,
  examDays,
  locked = new Set(),
  noNewClashes = false,
  maxMoves = 5,
  beamWidth = 12,
}: OptimizeInput): Plan[] {
  const startScore = scoreSchedule(exams, profiles, settings);
  const start: Plan = { moves: [], exams, score: startScore, cost: startScore.cost };
  if (exams.length === 0) return [start];

  const options = exams
    .filter((a) => !locked.has(a.id))
    .map((a) => ({ id: a.id, from: a.date, dates: candidateDates(a, examDays) }));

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

          const moved = moveExam(plan.exams, id, to);
          const score = scoreSchedule(moved, profiles, settings);
          const added = newClashes(startScore, score, profiles).clashes;
          if (noNewClashes && added > 0) continue;
          next.set(key, {
            moves,
            exams: moved,
            score,
            cost: score.cost + added * settings.newClashCost,
          });
        }
      }
    }

    beam = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, beamWidth);
    if (beam.length === 0 || beam[0].cost >= plans[depth - 1].cost - 1e-9) break;
    plans.push(beam[0]);
  }

  return plans;
}
