import type { Exam } from './core/model';
import type { Suggestion } from './core/suggest';
import { formatDate } from './core/dates';

export const students = (n: number): string => (n === 1 ? '1 student' : `${n} students`);

export const examName = (exam: Exam): string => `${exam.course} ${exam.title}`;

export function joinNames(names: string[]): string {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** What one suggested move does for everyone, including anyone it hurts. */
export function describeEffect(suggestion: Suggestion, clashingNow: number): string {
  const { clashingStudents, worseOff } = suggestion;
  const main =
    `This would change the number of students with two exams on one day ` +
    `from ${clashingNow} to ${clashingStudents}.`;
  return worseOff > 0 ? `${main} ${students(worseOff)} would get a new clash.` : main;
}

/** A message to the schedule office. Uses only totals, never other students' details. */
export function requestMessage(problem: string, suggestion: Suggestion, clashingNow: number): string {
  return [
    'Hello,',
    problem,
    `Could ${examName(suggestion.exam)} move from ${formatDate(suggestion.exam.date)} to ${formatDate(suggestion.to)}? ` +
      describeEffect(suggestion, clashingNow),
    'If this date is not possible, could you please tell me why?',
    'Thank you.',
  ].join('\n\n');
}
