import { describe, expect, it } from 'vitest';
import { parseExams, parseEnrollments } from './csv';
import { toDay } from './dates';
import { buildProfiles, DEFAULT_SETTINGS, EXAM_TYPES, type Exam } from './model';
import { candidateDates, examPeriod, examPeriods, inPeriod, moveExam, newClashes, optimize } from './optimize';
import { SAMPLE_EXAMS, SAMPLE_ENROLLMENTS } from './sample';
import { scoreSchedule } from './score';

const exam = (id: string, course: string, date: string, extra: Partial<Exam> = {}): Exam => ({
  id,
  course,
  type: 'Final',
  date,
  studyHours: 2,
  prepDays: 2,
  ...extra,
});

const settings = DEFAULT_SETTINGS;
const profiles = buildProfiles(SAMPLE_ENROLLMENTS);
const FINALS = SAMPLE_EXAMS.filter((e) => e.type === 'Final');
const examDays = examPeriods(SAMPLE_EXAMS).Final;
const type = 'Final';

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
    // 16 hours over 2 days is 8 a day, 2 above the capacity of 6 on each day.
    const score = scoreSchedule(
      [exam('a', 'A', '2027-02-14', { studyHours: 16 })],
      [{ courses: ['A'], count: 3 }],
      settings,
    );
    expect(score.overloadedStudents).toBe(3);
    expect(score.cost).toBe(3 * 4);
  });
});

describe('optimize', () => {
  const plans = optimize({ exams: FINALS, profiles, settings, type, examDays });

  it('improves with every extra move', () => {
    expect(plans.length).toBeGreaterThan(1);
    for (let k = 1; k < plans.length; k++) {
      expect(plans[k].moves).toHaveLength(k);
      expect(plans[k].cost).toBeLessThan(plans[k - 1].cost);
    }
  });

  it.each(EXAM_TYPES)('never leaves more students with a clash after an extra move (%s)', (t) => {
    const days = examPeriods(SAMPLE_EXAMS)[t];
    const result = optimize({
      exams: inPeriod(SAMPLE_EXAMS, days),
      profiles,
      settings,
      type: t,
      examDays: days,
    });
    const counts = result.map((p) => p.score.clashingStudents);
    expect(counts.length).toBeGreaterThan(1);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it('only uses days in the exam period', () => {
    for (const move of plans.at(-1)!.moves) expect(examDays).toContain(move.to);
  });

  it('gives nobody a new clash when that is forbidden', () => {
    const strict = optimize({ exams: FINALS, profiles, settings, type, examDays, noNewClashes: true });
    expect(strict.length).toBeGreaterThan(1);
    for (const plan of strict) {
      expect(newClashes(strict[0].score, plan.score, profiles).students).toBe(0);
    }
  });

  it('counts the students a move makes worse off', () => {
    const groups = [
      { courses: ['A', 'B'], count: 5 },
      { courses: ['B', 'C'], count: 2 },
    ];
    const exams = [exam('a', 'A', '2027-05-24'), exam('b', 'B', '2027-05-24'), exam('c', 'C', '2027-05-25')];
    const after = scoreSchedule(moveExam(exams, 'b', '2027-05-25'), groups, settings);
    expect(newClashes(scoreSchedule(exams, groups, settings), after, groups)).toEqual({
      clashes: 2,
      students: 2,
    });
  });

  it('moves only the chosen type, but still sees clashes with other types', () => {
    const exams = [
      exam('q', 'A', '2027-05-24', { type: 'Quiz' }),
      exam('f', 'B', '2027-05-24'),
      exam('g', 'C', '2027-05-25'),
    ];
    const groups = [{ courses: ['A', 'B'], count: 4 }];
    const days = examPeriods(exams).Final;
    const result = optimize({ exams, profiles: groups, settings, type, examDays: days });
    expect(result[0].score.clashingStudents).toBe(4);
    expect(result.at(-1)!.moves).toEqual([{ id: 'f', from: '2027-05-24', to: '2027-05-25' }]);
  });

  it('leaves locked exams alone', () => {
    const locked = new Set(plans.at(-1)!.moves.map((m) => m.id));
    const result = optimize({ exams: FINALS, profiles, settings, type, examDays, locked });
    for (const move of result.at(-1)!.moves) expect(locked.has(move.id)).toBe(false);
  });

  it('never suggests a date before the earliest one allowed', () => {
    const exams = FINALS.map((e) => ({ ...e, earliest: e.date }));
    const result = optimize({ exams, profiles, settings, type, examDays });
    expect(result.length).toBeGreaterThan(1);
    for (const plan of result) {
      for (const move of plan.moves) expect(move.to > move.from).toBe(true);
    }
  });

  it('matches a check of every possible pair of moves on the sample', () => {
    const all = FINALS.flatMap((a) =>
      candidateDates(a, examDays).map((date) => ({ id: a.id, date })),
    );
    let best = Infinity;
    all.forEach((first, i) => {
      for (const second of all.slice(i + 1)) {
        if (first.id === second.id) continue;
        const moved = moveExam(
          moveExam(FINALS, first.id, first.date),
          second.id,
          second.date,
        );
        const score = scoreSchedule(moved, profiles, settings);
        const added = newClashes(plans[0].score, score, profiles).clashes;
        best = Math.min(best, score.cost + added * settings.newClashCost);
      }
    });
    expect(plans[2].cost).toBeCloseTo(best, 6);
  });
});

describe('exam period', () => {
  const exams = [exam('a', 'A', '2027-05-25'), exam('b', 'B', '2027-05-26'), exam('c', 'C', '2027-06-02')];

  it('covers first to last exam on weekdays that already hold exams', () => {
    // Tuesday and Wednesday exams only, so no other weekday is offered.
    expect(examPeriod(exams)).toEqual(['2027-05-25', '2027-05-26', '2027-06-01', '2027-06-02']);
  });

  it('gives each exam type its own days', () => {
    const mixed = [...exams, exam('q', 'A', '2027-02-14', { type: 'Quiz' })];
    expect(examPeriods(mixed)).toEqual({ Quiz: ['2027-02-14'], Midterm: [], Final: examPeriod(exams) });
    expect(inPeriod(mixed, examPeriods(mixed).Final)).toEqual(exams);
  });

  it('respects the earliest date of an exam', () => {
    expect(candidateDates(exams[1], examPeriod(exams))).toEqual(['2027-05-25', '2027-06-01', '2027-06-02']);
    expect(candidateDates({ ...exams[1], earliest: '2027-05-26' }, examPeriod(exams))).toEqual([
      '2027-06-01',
      '2027-06-02',
    ]);
  });
});

describe('csv', () => {
  const header = 'course,type,date,study_hours,prep_days';

  it('reads quoted cells and numbers', () => {
    const [a] = parseExams(`${header}\n"Math, Discrete",midterm,2027-02-14,6,3`);
    expect(a).toMatchObject({ course: 'Math, Discrete', type: 'Midterm', studyHours: 6, prepDays: 3 });
  });

  it('names the line and the problem', () => {
    expect(() => parseExams(`${header}\nMath,Quiz,2027-02-30,6,3`)).toThrow(/line 2.*2027-02-30/);
    expect(() => parseExams(`${header}\nMath,Project,2027-02-14,6,3`)).toThrow(/Use Quiz, Midterm or Final/);
    expect(() => parseEnrollments('student_id\n1')).toThrow(/missing these columns: course/);
  });
});
