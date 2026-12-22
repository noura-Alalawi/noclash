export const EXAM_TYPES = ['Quiz', 'Midterm', 'Final'] as const;
export type ExamType = (typeof EXAM_TYPES)[number];

export interface Exam {
  id: string;
  course: string;
  type: ExamType;
  /** ISO date, e.g. "2027-02-14". */
  date: string;
  /** Total hours a typical student needs to prepare. */
  studyHours: number;
  /** How many calendar days before the date that preparation is spread over. */
  prepDays: number;
  /** If set, never move it before this ISO date, so students keep the study time they planned. */
  earliest?: string;
}

export interface Enrollment {
  student: string;
  course: string;
}

/** Students taking exactly the same courses have the same schedule, so we score them once. */
export interface Profile {
  courses: string[];
  count: number;
}

export interface Settings {
  /** Study hours a student can reasonably manage in one day. */
  dailyCapacity: number;
  /** How many overload hours one same-day clash is worth. */
  clashCost: number;
  /** Extra cost of a clash a student did not have before, so new clashes are a last resort. */
  newClashCost: number;
}

export const DEFAULT_SETTINGS: Settings = {
  dailyCapacity: 6,
  clashCost: 8,
  newClashCost: 16,
};

export function buildProfiles(enrollments: Enrollment[]): Profile[] {
  const byStudent = new Map<string, Set<string>>();
  for (const { student, course } of enrollments) {
    if (!byStudent.has(student)) byStudent.set(student, new Set());
    byStudent.get(student)!.add(course);
  }

  const groups = new Map<string, Profile>();
  for (const courseSet of byStudent.values()) {
    const courses = [...courseSet].sort();
    const key = JSON.stringify(courses);
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { courses, count: 1 });
  }
  return [...groups.values()];
}
