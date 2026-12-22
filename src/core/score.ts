import { toDay } from './dates';
import type { Assessment, Profile, Settings } from './model';

export interface Score {
  /** What the optimizer minimizes: clashes plus overload, summed over students. */
  cost: number;
  /** Students with at least one day holding two or more assessments. */
  clashingStudents: number;
  /** Students with at least one day above the daily study capacity. */
  overloadedStudents: number;
  /** Clashes per profile, in the same order as the profiles. */
  profileClashes: number[];
  /** Day number -> students who have a clash that day. */
  clashesByDay: Map<number, number>;
}

export function scoreSchedule(
  assessments: Assessment[],
  profiles: Profile[],
  settings: Settings,
): Score {
  const items = assessments.map((a) => ({ ...a, day: toDay(a.date) }));
  const clashesByDay = new Map<number, number>();
  const profileClashes: number[] = [];
  let cost = 0;
  let clashingStudents = 0;
  let overloadedStudents = 0;

  for (const profile of profiles) {
    const dueCount = new Map<number, number>();
    const studyLoad = new Map<number, number>();

    for (const item of items) {
      if (!profile.courses.includes(item.course)) continue;
      dueCount.set(item.day, (dueCount.get(item.day) ?? 0) + 1);
      const hoursPerDay = item.studyHours / item.prepDays;
      for (let back = 1; back <= item.prepDays; back++) {
        const day = item.day - back;
        studyLoad.set(day, (studyLoad.get(day) ?? 0) + hoursPerDay);
      }
    }

    let clashes = 0;
    for (const [day, due] of dueCount) {
      if (due < 2) continue;
      clashes += due - 1;
      clashesByDay.set(day, (clashesByDay.get(day) ?? 0) + profile.count);
    }

    let overload = 0;
    for (const hours of studyLoad.values()) {
      overload += Math.max(0, hours - settings.dailyCapacity);
    }

    profileClashes.push(clashes);
    cost += profile.count * (clashes * settings.clashCost + overload);
    if (clashes > 0) clashingStudents += profile.count;
    if (overload > 1e-9) overloadedStudents += profile.count;
  }

  return { cost, clashingStudents, overloadedStudents, profileClashes, clashesByDay };
}
