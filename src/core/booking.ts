import { toDay, toIso, weekday } from './dates';
import type { Exam, ExamType, Profile } from './model';
import { moveExam, type Move, type Periods } from './optimize';

export interface Blocker {
  exam: Exam;
  /** Students who take both courses, so they would have two exams that day. */
  students: number;
}

export interface Booking {
  id: string;
  course: string;
  type: ExamType;
  date: string;
  /** The exam this booking moves. Leave it out to add a new exam. */
  replaces?: string;
}

/** What the schedule office tells a teacher when it changes an exam date. */
export interface Notice {
  id: string;
  examId: string;
  course: string;
  type: ExamType;
  from: string;
  to: string;
  reason: string;
  sentAt: string;
  read: boolean;
}

/** Usual study time for an exam that a teacher adds. */
const EFFORT: Record<ExamType, Pick<Exam, 'studyHours' | 'prepDays'>> = {
  Quiz: { studyHours: 3, prepDays: 2 },
  Midterm: { studyHours: 9, prepDays: 3 },
  Final: { studyHours: 13, prepDays: 4 },
};

/** Students who take both courses. For one course twice, everyone in it. */
export const sharedStudents = (a: string, b: string, profiles: Profile[]): number =>
  profiles.filter((p) => p.courses.includes(a) && p.courses.includes(b)).reduce((sum, p) => sum + p.count, 0);

/** Exams that stop a course from using a day, because at least one student takes both. */
export const blockers = (course: string, date: string, exams: Exam[], profiles: Profile[]): Blocker[] =>
  exams
    .filter((e) => e.date === date)
    .map((exam) => ({ exam, students: sharedStudents(course, exam.course, profiles) }))
    .filter((b) => b.students > 0);

/** Every teaching day from the start of the first exam month to the last exam. */
export function semesterDays(exams: Exam[]): string[] {
  if (exams.length === 0) return [];
  const dates = exams.map((e) => e.date).sort();
  const weekdays = new Set(dates.map((d) => weekday(toDay(d))));
  const days: string[] = [];
  for (let day = toDay(`${dates[0].slice(0, 7)}-01`); day <= toDay(dates[dates.length - 1]); day++) {
    if (weekdays.has(weekday(day))) days.push(toIso(day));
  }
  return days;
}

/** Midterms and finals stay in their own weeks. Quizzes can be on any day before finals. */
export function bookableDays(type: ExamType, periods: Periods, days: string[]): string[] {
  if (type !== 'Quiz') return periods[type].length > 0 ? periods[type] : days;
  const finals = periods.Final[0];
  return finals ? days.filter((d) => d < finals) : days;
}

/** The exams after a teacher books a day, or null if a student would get two exams that day. */
export function book(exams: Exam[], profiles: Profile[], booking: Booking): Exam[] | null {
  const { id, course, type, date, replaces } = booking;
  const others = exams.filter((e) => e.id !== replaces);
  if (blockers(course, date, others, profiles).length > 0) return null;
  if (replaces) return moveExam(exams, replaces, date);
  return [...exams, { id, course, type, date, ...EFFORT[type] }];
}

/** Applies date changes by the schedule office and writes one notice for each exam. */
export function changeDates(exams: Exam[], moves: Move[], reason: string, sentAt: string) {
  const notices: Notice[] = [];
  let next = exams;
  for (const { id, from, to } of moves) {
    const exam = exams.find((e) => e.id === id && e.date === from);
    // Someone moved or cancelled this exam in another window, so this change is out of date.
    if (!exam) return null;
    next = moveExam(next, id, to);
    const { course, type } = exam;
    notices.push({
      id: `${sentAt}-${id}`,
      examId: id,
      course,
      type,
      from,
      to,
      reason,
      sentAt,
      read: false,
    });
  }
  return { exams: next, notices };
}
