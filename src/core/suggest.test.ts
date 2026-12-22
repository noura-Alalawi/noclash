import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS as settings, type Exam } from './model';
import { examPeriods } from './optimize';
import { suggestMove } from './suggest';

const exam = (course: string, date: string): Exam => ({
  id: course,
  course,
  type: 'Final',
  date,
  studyHours: 2,
  prepDays: 1,
});

const exams = [exam('A', '2027-05-24'), exam('B', '2027-05-24'), exam('C', '2027-05-25')];
const periods = { ...examPeriods(exams), Final: ['2027-05-24', '2027-05-25', '2027-05-26'] };
const profiles = [
  { courses: ['A', 'B'], count: 5 },
  { courses: ['B', 'C'], count: 3 },
];

describe('suggestMove', () => {
  it('fixes the clash without making another one', () => {
    const result = suggestMove({ exams, movable: [exams[1]], profiles, settings, periods });
    expect(result).toMatchObject({ to: '2027-05-26', clashingNow: 5, clashingAfter: 0, worseOff: 0 });
  });

  it('avoids days that are taken for this student, even if other students are fine', () => {
    const input = { exams, movable: [exams[0]], profiles, settings, periods };
    expect(suggestMove(input)?.to).toBe('2027-05-25');
    expect(suggestMove({ ...input, keepFree: ['A', 'B', 'C'] })?.to).toBe('2027-05-26');
  });

  it('returns null when nothing would improve', () => {
    expect(suggestMove({ exams, movable: [exams[2]], profiles, settings, periods })).toBeNull();
    expect(suggestMove({ exams, movable: [], profiles, settings, periods })).toBeNull();
  });
});
