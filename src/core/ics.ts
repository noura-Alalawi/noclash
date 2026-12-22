import { formatDate, toDay, toIso } from './dates';
import type { Exam } from './model';

const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
const compact = (iso: string) => iso.replaceAll('-', '');

/** The day a student should begin, so the study hours fit before the exam. */
export const studyStart = (exam: Exam): string => toIso(toDay(exam.date) - exam.prepDays);

/** An iCalendar file with one all-day event per exam. Phone and computer calendars can open it. */
export function toCalendarFile(exams: Exam[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const events = exams.flatMap((exam) => [
    'BEGIN:VEVENT',
    `UID:${encodeURIComponent(exam.id)}@noclash`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(exam.date)}`,
    `DTEND;VALUE=DATE:${compact(toIso(toDay(exam.date) + 1))}`,
    `SUMMARY:${escape(`${exam.course} ${exam.type}`)}`,
    `DESCRIPTION:${escape(`Start studying by ${formatDate(studyStart(exam))}. About ${exam.studyHours} hours.`)}`,
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NoClash//Exams//EN', ...events, 'END:VCALENDAR', ''].join(
    '\r\n',
  );
}
