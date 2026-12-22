/** Weekday numbers follow JavaScript: 0 = Sunday ... 6 = Saturday. */
export interface Assessment {
  id: string;
  course: string;
  title: string;
  /** ISO date, e.g. "2027-02-14". */
  date: string;
  /** Total hours a typical student needs to prepare. */
  studyHours: number;
  /** How many calendar days before the date that preparation is spread over. */
  prepDays: number;
  /** Weekdays the course meets. An assessment can only move to one of these. */
  meetingDays: number[];
  /** If set, never move it before this ISO date, because the material is not taught yet. */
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
  /** Furthest an assessment may move, in calendar days. */
  maxShift: number;
}

export const DEFAULT_SETTINGS: Settings = {
  dailyCapacity: 4,
  clashCost: 8,
  maxShift: 7,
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
