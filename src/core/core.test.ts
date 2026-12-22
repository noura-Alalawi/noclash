import { describe, expect, it } from 'vitest';
import { parseAssessments, parseEnrollments } from './csv';
import { toDay, weekday } from './dates';
import { buildProfiles, DEFAULT_SETTINGS, type Assessment } from './model';
import { candidateDates, moveAssessment, optimize, scheduleRange } from './optimize';
import { SAMPLE_ASSESSMENTS, SAMPLE_ENROLLMENTS } from './sample';
import { scoreSchedule } from './score';

const exam = (id: string, course: string, date: string, extra: Partial<Assessment> = {}): Assessment => ({
  id,
  course,
  title: 'Exam',
  date,
  studyHours: 2,
  prepDays: 2,
  meetingDays: [0, 1, 2, 3, 4],
  ...extra,
});

const settings = DEFAULT_SETTINGS;
const profiles = buildProfiles(SAMPLE_ENROLLMENTS);

describe('buildProfiles', () => {
  it('groups students who take the same courses, ignoring order and duplicates', () => {
    const result = buildProfiles([
      { student: '1', course: 'A' },
      { student: '1', course: 'B' },
      { student: '2', course: 'B' },
      { student: '2', course: 'A' },
      { student: '2', course: 'A' },
      { student: '3', course: 'A' },
    ]);
    expect(result).toEqual([
      { courses: ['A', 'B'], count: 2 },
      { courses: ['A'], count: 1 },
    ]);
  });
});

describe('scoreSchedule', () => {
  it('counts a clash only for students taking both courses', () => {
    const score = scoreSchedule(
      [exam('a', 'A', '2027-02-14'), exam('b', 'B', '2027-02-14')],
      [
        { courses: ['A', 'B'], count: 5 },
        { courses: ['A'], count: 20 },
      ],
      settings,
    );
    expect(score.clashingStudents).toBe(5);
    expect(score.clashesByDay.get(toDay('2027-02-14'))).toBe(5);
    expect(score.cost).toBe(5 * settings.clashCost);
  });

  it('measures study hours above the daily capacity', () => {
    // 12 hours over 2 days is 6 a day, 2 above the capacity of 4 on each day.
    const score = scoreSchedule(
      [exam('a', 'A', '2027-02-14', { studyHours: 12 })],
      [{ courses: ['A'], count: 3 }],
      settings,
    );
    expect(score.overloadedStudents).toBe(3);
    expect(score.cost).toBe(3 * 4);
  });
});

describe('optimize', () => {
  const plans = optimize({ assessments: SAMPLE_ASSESSMENTS, profiles, settings });

  it('improves with every extra move', () => {
    expect(plans.length).toBeGreaterThan(1);
    for (let k = 1; k < plans.length; k++) {
      expect(plans[k].moves).toHaveLength(k);
      expect(plans[k].score.cost).toBeLessThan(plans[k - 1].score.cost);
    }
  });

  it('only uses days the course meets, within the allowed shift', () => {
    for (const move of plans.at(-1)!.moves) {
      const original = SAMPLE_ASSESSMENTS.find((a) => a.id === move.id)!;
      expect(original.meetingDays).toContain(weekday(toDay(move.to)));
      expect(Math.abs(toDay(move.to) - toDay(move.from))).toBeLessThanOrEqual(settings.maxShift);
    }
  });

  it('never gives a student more clashes than before', () => {
    for (const plan of plans) {
      plan.score.profileClashes.forEach((clashes, i) => {
        expect(clashes).toBeLessThanOrEqual(plans[0].score.profileClashes[i]);
      });
    }
  });

  it('leaves locked assessments alone', () => {
    const locked = new Set(plans.at(-1)!.moves.map((m) => m.id));
    const result = optimize({ assessments: SAMPLE_ASSESSMENTS, profiles, settings, locked });
    for (const move of result.at(-1)!.moves) expect(locked.has(move.id)).toBe(false);
  });

  it('never suggests a date before the earliest one allowed', () => {
    // The unrestricted plan does move something earlier, so this rule has work to do.
    expect(plans.at(-1)!.moves.some((m) => m.to < m.from)).toBe(true);

    const assessments = SAMPLE_ASSESSMENTS.map((a) => ({ ...a, earliest: a.date }));
    const result = optimize({ assessments, profiles, settings });
    expect(result.length).toBeGreaterThan(1);
    for (const plan of result) {
      for (const move of plan.moves) expect(move.to > move.from).toBe(true);
    }
  });

  it('applies the earliest date to one assessment without limiting the others', () => {
    const range = scheduleRange(SAMPLE_ASSESSMENTS);
    const midterm = SAMPLE_ASSESSMENTS.find((a) => a.id === 'Databases-Midterm')!;
    expect(candidateDates(midterm, range, settings)).toEqual([
      '2027-02-16', '2027-02-18', '2027-02-25', '2027-03-02',
    ]);
    expect(candidateDates({ ...midterm, earliest: midterm.date }, range, settings)).toEqual([
      '2027-02-25', '2027-03-02',
    ]);
  });

  it('matches a check of every possible pair of moves on the sample', () => {
    const range = scheduleRange(SAMPLE_ASSESSMENTS);
    const all = SAMPLE_ASSESSMENTS.flatMap((a) =>
      candidateDates(a, range, settings).map((date) => ({ id: a.id, date })),
    );
    let best = Infinity;
    all.forEach((first, i) => {
      for (const second of all.slice(i + 1)) {
        if (first.id === second.id) continue;
        const moved = moveAssessment(
          moveAssessment(SAMPLE_ASSESSMENTS, first.id, first.date),
          second.id,
          second.date,
        );
        const score = scoreSchedule(moved, profiles, settings);
        const fair = score.profileClashes.every((c, p) => c <= plans[0].score.profileClashes[p]);
        if (fair) best = Math.min(best, score.cost);
      }
    });
    expect(plans[2].score.cost).toBeCloseTo(best, 6);
  });
});

describe('csv', () => {
  const header = 'course,title,date,study_hours,prep_days,meeting_days';

  it('reads quoted cells and weekday lists', () => {
    const [a] = parseAssessments(`${header}\n"Math, Discrete",Test,2027-02-14,6,3,Sun|Tue`);
    expect(a).toMatchObject({ course: 'Math, Discrete', studyHours: 6, meetingDays: [0, 2] });
  });

  it('names the line and the problem', () => {
    expect(() => parseAssessments(`${header}\nMath,Test,2027-02-30,6,3,Sun`)).toThrow(/line 2.*2027-02-30/);
    expect(() => parseEnrollments('student_id\n1')).toThrow(/missing these columns: course/);
  });
});
