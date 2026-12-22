import type { Enrollment, Exam, ExamType } from './model';

// An invented exam schedule for one semester. No real students, courses or university.
// The Software Engineering final has no date yet, so a teacher can book it.
const exam = (
  course: string,
  type: ExamType,
  date: string,
  studyHours: number,
  prepDays: number,
): Exam => ({ id: `${course}-${type}`, course, type, date, studyHours, prepDays });

export const SAMPLE_EXAMS: Exam[] = [
  exam('Programming 1', 'Quiz', '2027-02-14', 3, 2),
  exam('Data Structures', 'Quiz', '2027-02-15', 3, 2),
  exam('Operating Systems', 'Quiz', '2027-02-16', 3, 2),
  exam('Software Engineering', 'Quiz', '2027-02-16', 3, 2),
  exam('Calculus', 'Quiz', '2027-02-17', 4, 2),
  exam('Discrete Math', 'Quiz', '2027-02-18', 3, 2),
  exam('Databases', 'Quiz', '2027-02-21', 3, 2),
  exam('Statistics', 'Quiz', '2027-02-21', 3, 2),
  exam('Physics', 'Quiz', '2027-02-22', 4, 2),
  exam('Computer Networks', 'Quiz', '2027-02-23', 3, 2),
  exam('Academic English', 'Quiz', '2027-02-24', 2, 1),
  exam('Artificial Intelligence', 'Quiz', '2027-02-25', 3, 2),

  exam('Discrete Math', 'Midterm', '2027-03-28', 9, 3),
  exam('Operating Systems', 'Midterm', '2027-03-29', 10, 3),
  exam('Programming 1', 'Midterm', '2027-03-30', 8, 3),
  exam('Physics', 'Midterm', '2027-03-30', 10, 3),
  exam('Data Structures', 'Midterm', '2027-03-31', 10, 3),
  exam('Computer Networks', 'Midterm', '2027-04-01', 9, 3),
  exam('Artificial Intelligence', 'Midterm', '2027-04-01', 9, 3),
  exam('Calculus', 'Midterm', '2027-04-04', 10, 3),
  exam('Databases', 'Midterm', '2027-04-05', 9, 3),
  exam('Statistics', 'Midterm', '2027-04-05', 9, 3),
  exam('Software Engineering', 'Midterm', '2027-04-06', 8, 3),
  exam('Academic English', 'Midterm', '2027-04-08', 4, 2),

  exam('Programming 1', 'Final', '2027-05-23', 10, 3),
  exam('Databases', 'Final', '2027-05-26', 12, 4),
  exam('Discrete Math', 'Final', '2027-05-26', 14, 4),
  exam('Calculus', 'Final', '2027-05-27', 14, 4),
  exam('Physics', 'Final', '2027-05-27', 14, 4),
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
