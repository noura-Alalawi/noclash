import type { Enrollment, Exam } from './model';

// An invented finals schedule. No real students, courses or university.
const exam = (
  course: string,
  title: string,
  date: string,
  studyHours: number,
  prepDays: number,
): Exam => ({ id: `${course}-${title}`, course, title, date, studyHours, prepDays });

export const SAMPLE_EXAMS: Exam[] = [
  exam('Programming 1', 'Practical', '2027-05-23', 6, 2),
  exam('Software Engineering', 'Final', '2027-05-24', 12, 4),
  exam('Data Structures', 'Practical', '2027-05-25', 6, 2),
  exam('Databases', 'Final', '2027-05-26', 12, 4),
  exam('Discrete Math', 'Final', '2027-05-26', 14, 4),
  exam('Calculus', 'Final', '2027-05-27', 14, 4),
  exam('Physics', 'Final', '2027-05-27', 14, 4),
  exam('Programming 1', 'Final', '2027-05-30', 10, 3),
  exam('Operating Systems', 'Final', '2027-05-31', 15, 4),
  exam('Computer Networks', 'Final', '2027-05-31', 12, 4),
  exam('Data Structures', 'Final', '2027-06-01', 15, 4),
  exam('Statistics', 'Final', '2027-06-01', 12, 4),
  exam('Academic English', 'Final', '2027-06-02', 5, 2),
  exam('Artificial Intelligence', 'Final', '2027-06-03', 12, 4),
];

/** Small seeded generator, so the demo shows the same numbers every time. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const YEARS = [
  ['Programming 1', 'Calculus', 'Physics', 'Academic English'],
  ['Data Structures', 'Databases', 'Discrete Math', 'Statistics'],
  ['Operating Systems', 'Software Engineering', 'Computer Networks', 'Artificial Intelligence'],
];

function buildEnrollments(): Enrollment[] {
  const random = seededRandom(2026);
  const pick = <T,>(list: T[]): T => list[Math.floor(random() * list.length)];
  const enrollments: Enrollment[] = [];

  for (let i = 1; i <= 360; i++) {
    const year = i % YEARS.length;
    const courses = new Set<string>();
    if (random() < 0.15) {
      // Part-time students, many of them working, take only two courses.
      while (courses.size < 2) courses.add(pick(YEARS[year]));
    } else {
      for (const course of YEARS[year]) if (random() < 0.75) courses.add(course);
      // Some students retake a course or work ahead, which mixes the years.
      if (courses.size < 2 || random() < 0.3) courses.add(pick(YEARS[(year + 1) % YEARS.length]));
    }
    for (const course of courses) enrollments.push({ student: `S${i}`, course });
  }
  return enrollments;
}

export const SAMPLE_ENROLLMENTS = buildEnrollments();
