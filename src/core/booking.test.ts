import { describe, expect, it } from 'vitest';
import { blockers, book, bookableDays, changeDates, semesterDays } from './booking';
import type { Exam, ExamType } from './model';
import { examPeriods } from './optimize';

const exam = (course: string, type: ExamType, date: string): Exam => ({
  id: `${course}-${type}`,
  course,
  type,
  date,
  studyHours: 2,
  prepDays: 1,
});

const exams = [
  exam('A', 'Quiz', '2027-02-15'),
  exam('A', 'Final', '2027-05-24'),
  exam('B', 'Final', '2027-05-25'),
  exam('C', 'Final', '2027-05-26'),
];
const profiles = [
  { courses: ['A', 'B'], count: 5 },
  { courses: ['C'], count: 3 },
];

describe('booking a day', () => {
  it('refuses a day when even one group of students would have two exams', () => {
    expect(blockers('A', '2027-05-25', exams, profiles)).toEqual([{ exam: exams[2], students: 5 }]);
    const booking = { id: 'x', course: 'A', type: 'Final', date: '2027-05-25', replaces: 'A-Final' } as const;
    expect(book(exams, profiles, booking)).toBeNull();
  });

  it('allows a day when no student takes both courses', () => {
    const booking = { id: 'x', course: 'A', type: 'Final', date: '2027-05-26', replaces: 'A-Final' } as const;
    const next = book(exams, profiles, booking)!;
    expect(next).toHaveLength(exams.length);
    expect(next.find((e) => e.id === 'A-Final')!.date).toBe('2027-05-26');
  });

  it('adds a new exam, but not on a day the course already uses', () => {
    const quiz = { id: 'q2', course: 'A', type: 'Quiz' } as const;
    expect(book(exams, profiles, { ...quiz, date: '2027-03-01' })).toHaveLength(exams.length + 1);
    expect(book(exams, profiles, { ...quiz, date: '2027-02-15' })).toBeNull();
  });
});

describe('days a teacher can choose', () => {
  const days = semesterDays(exams);
  const periods = examPeriods(exams);

  it('covers teaching days from the first exam month to the last exam', () => {
    expect(days[0]).toBe('2027-02-01');
    expect(days.at(-1)).toBe('2027-05-26');
    expect(days).not.toContain('2027-02-05');
  });

  it('keeps finals in finals and quizzes before them', () => {
    expect(bookableDays('Final', periods, days)).toEqual(['2027-05-24', '2027-05-25', '2027-05-26']);
    expect(bookableDays('Quiz', periods, days).at(-1)).toBe('2027-05-19');
    // There are no midterms to define a period, so any day is allowed.
    expect(bookableDays('Midterm', periods, days)).toEqual(days);
  });
});

describe('changes by the schedule office', () => {
  const swap = [
    { id: 'A-Final', from: '2027-05-24', to: '2027-05-25' },
    { id: 'B-Final', from: '2027-05-25', to: '2027-05-24' },
  ];

  it('swaps two exams and writes to both teachers', () => {
    const result = changeDates(exams, swap, 'Room problem', '2027-01-05T10:00:00Z')!;
    expect(result.exams.find((e) => e.id === 'A-Final')!.date).toBe('2027-05-25');
    expect(result.exams.find((e) => e.id === 'B-Final')!.date).toBe('2027-05-24');
    expect(result.notices.map((n) => [n.course, n.from, n.to, n.reason])).toEqual([
      ['A', '2027-05-24', '2027-05-25', 'Room problem'],
      ['B', '2027-05-25', '2027-05-24', 'Room problem'],
    ]);
  });

  it('stops if an exam has moved since the office looked at it', () => {
    expect(changeDates(exams, [{ ...swap[0], from: '2027-05-26' }], 'x', 'now')).toBeNull();
  });
});
