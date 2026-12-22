import type { Assessment, Enrollment } from './model';

// An invented department. No real students or courses.
const SUN_TUE = [0, 2];
const MON_WED = [1, 3];
const TUE_THU = [2, 4];

const row = (
  course: string,
  title: string,
  date: string,
  studyHours: number,
  prepDays: number,
  meetingDays: number[],
): Assessment => ({ id: `${course}-${title}`, course, title, date, studyHours, prepDays, meetingDays });

export const SAMPLE_ASSESSMENTS: Assessment[] = [
  row('Data Structures', 'Quiz 1', '2027-02-09', 3, 2, SUN_TUE),
  row('Data Structures', 'Midterm', '2027-02-23', 12, 5, SUN_TUE),
  row('Databases', 'ER project', '2027-02-16', 8, 5, TUE_THU),
  row('Databases', 'Midterm', '2027-02-23', 10, 5, TUE_THU),
  row('Discrete Math', 'Test 1', '2027-02-10', 6, 3, MON_WED),
  row('Discrete Math', 'Test 2', '2027-02-24', 8, 4, MON_WED),
  row('Statistics', 'Midterm', '2027-02-24', 9, 4, MON_WED),
  row('Statistics', 'Quiz 1', '2027-02-08', 3, 2, MON_WED),
  row('Operating Systems', 'Lab report', '2027-02-16', 6, 3, SUN_TUE),
  row('Operating Systems', 'Midterm', '2027-02-28', 12, 5, SUN_TUE),
  row('Software Engineering', 'Design review', '2027-02-16', 7, 4, TUE_THU),
  row('Software Engineering', 'Midterm', '2027-03-02', 9, 4, TUE_THU),
  row('Computer Networks', 'Midterm', '2027-02-22', 10, 5, MON_WED),
  row('Artificial Intelligence', 'Project 1', '2027-02-22', 10, 6, MON_WED),
  row('Artificial Intelligence', 'Quiz 2', '2027-03-03', 4, 2, MON_WED),
];

/** Small seeded generator, so the demo shows the same numbers every time. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function buildEnrollments(): Enrollment[] {
  const random = seededRandom(2026);
  const second = ['Data Structures', 'Databases', 'Discrete Math', 'Statistics'];
  const third = ['Operating Systems', 'Software Engineering', 'Computer Networks', 'Artificial Intelligence'];
  const enrollments: Enrollment[] = [];

  for (let i = 1; i <= 240; i++) {
    const [own, other] = i <= 130 ? [second, third] : [third, second];
    const courses = own.filter(() => random() < 0.82);
    // Real students retake courses and work ahead, so some mix both years.
    if (random() < 0.35) courses.push(other[Math.floor(random() * other.length)]);
    if (courses.length === 0) courses.push(own[0]);
    for (const course of courses) enrollments.push({ student: `S${i}`, course });
  }
  return enrollments;
}

export const SAMPLE_ENROLLMENTS = buildEnrollments();
