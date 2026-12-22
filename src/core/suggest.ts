import type { Exam, Profile, Settings } from './model';
import { candidateDates, moveExam, newClashes } from './optimize';
import { scoreSchedule } from './score';

export interface Suggestion {
  exam: Exam;
  to: string;
  /** Students with a clash anywhere in the schedule after this one move. */
  clashingStudents: number;
  /** Students who would get a clash they do not have now. */
  worseOff: number;
}

interface SuggestInput {
  exams: Exam[];
  /** The exams that may move. Only one of them moves. */
  movable: Exam[];
  profiles: Profile[];
  settings: Settings;
  examDays: string[];
  /** Skip dates that already hold an exam from one of these courses. */
  keepFree?: string[];
}

/** The single move that helps all students most, or null if no move helps. */
export function suggestMove({
  exams,
  movable,
  profiles,
  settings,
  examDays,
  keepFree = [],
}: SuggestInput): Suggestion | null {
  const before = scoreSchedule(exams, profiles, settings);
  let best: Suggestion | null = null;
  let bestCost = before.cost;

  for (const exam of movable) {
    for (const to of candidateDates(exam, examDays)) {
      const taken = exams.some((e) => e.id !== exam.id && e.date === to && keepFree.includes(e.course));
      if (taken) continue;
      const after = scoreSchedule(moveExam(exams, exam.id, to), profiles, settings);
      const added = newClashes(before, after, profiles);
      const cost = after.cost + added.clashes * settings.newClashCost;
      if (cost >= bestCost) continue;
      bestCost = cost;
      best = { exam, to, clashingStudents: after.clashingStudents, worseOff: added.students };
    }
  }
  return best;
}

/** Students in one exam who have another exam on the given date. */
export function studentsBusyOn(date: string, exam: Exam, exams: Exam[], profiles: Profile[]): number {
  const others = exams.filter((e) => e.id !== exam.id && e.date === date);
  return profiles
    .filter((p) => p.courses.includes(exam.course) && others.some((e) => p.courses.includes(e.course)))
    .reduce((sum, p) => sum + p.count, 0);
}
