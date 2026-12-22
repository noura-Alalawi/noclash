import type { Exam, ExamType } from './core/model';
import type { Notice } from './core/booking';
import type { Suggestion } from './core/suggest';
import { formatDate } from './core/dates';

export const students = (n: number): string => (n === 1 ? '1 student' : `${n} students`);

export const examName = (exam: Exam): string => `${exam.course} ${exam.type}`;

/** Reads naturally after "during". */
export const PERIOD_NAMES: Record<ExamType, string> = {
  Quiz: 'the quiz weeks',
  Midterm: 'midterms',
  Final: 'finals',
};

export function joinNames(names: string[]): string {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** What one suggested move does for everyone, including anyone it hurts. */
export function describeEffect({ exam, clashingNow, clashingAfter, worseOff }: Suggestion): string {
  const main =
    `This would change the number of students with two exams on one day during ` +
    `${PERIOD_NAMES[exam.type]} from ${clashingNow} to ${clashingAfter}.`;
  return worseOff > 0 ? `${main} ${students(worseOff)} would get a new clash.` : main;
}

/** A message to the schedule office. Uses only totals, never other students' details. */
export function requestMessage(problem: string, suggestion: Suggestion): string {
  const { exam, to } = suggestion;
  return [
    'Hello,',
    problem,
    `Could ${examName(exam)} move from ${formatDate(exam.date)} to ${formatDate(to)}? ${describeEffect(suggestion)}`,
    'If this date is not possible, could you please tell me why?',
    'Thank you.',
  ].join('\n\n');
}

/** The email a teacher gets when the schedule office changes an exam date. */
export function noticeEmail({ course, type, from, to, reason }: Notice) {
  return {
    subject: `New date for your ${course} ${type}`,
    body: [
      'Hello,',
      `The date of your ${course} ${type} has changed.`,
      `Old date: ${formatDate(from)}\nNew date: ${formatDate(to)}\nReason: ${reason}`,
      'Students can already see the new date.',
      'Schedule office',
    ].join('\n\n'),
  };
}
