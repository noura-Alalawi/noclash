import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS as settings, type Exam } from './model';
import { studentsBusyOn, suggestMove } from './suggest';

const exam = (course: string, date: string): Exam => ({
  id: course,
  course,
  title: 'Final',
  date,
  studyHours: 2,
  prepDays: 1,
});

const examDays = ['2027-05-24', '2027-05-25', '2027-05-26'];
const exams = [exam('A', '2027-05-24'), exam('B', '2027-05-24'), exam('C', '2027-05-25')];
const profiles = [
  { courses: ['A', 'B'], count: 5 },
  { courses: ['B', 'C'], count: 3 },
];

describe('suggestMove', () => {
  it('fixes the clash without making another one', () => {
    const result = suggestMove({ exams, movable: [exams[1]], profiles, settings, examDays });
    expect(result).toMatchObject({ to: '2027-05-26', clashingStudents: 0, worseOff: 0 });
  });

  it('avoids days that are taken for this student, even if other students are fine', () => {
    const input = { exams, movable: [exams[0]], profiles, settings, examDays };
    expect(suggestMove(input)?.to).toBe('2027-05-25');
    expect(suggestMove({ ...input, keepFree: ['A', 'B', 'C'] })?.to).toBe('2027-05-26');
  });

  it('returns null when nothing would improve', () => {
    expect(suggestMove({ exams, movable: [exams[2]], profiles, settings, examDays })).toBeNull();
    expect(suggestMove({ exams, movable: [], profiles, settings, examDays })).toBeNull();
  });
});

describe('studentsBusyOn', () => {
  it('counts only students in the exam who have another exam that day', () => {
    expect(studentsBusyOn('2027-05-24', exams[1], exams, profiles)).toBe(5);
    expect(studentsBusyOn('2027-05-25', exams[1], exams, profiles)).toBe(3);
    expect(studentsBusyOn('2027-05-26', exams[1], exams, profiles)).toBe(0);
  });
});
