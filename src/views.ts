import type { Exam, Profile, Settings } from './core/model';
import type { Periods } from './core/optimize';
import type { Score } from './core/score';

export const VIEWS = [
  { id: 'student', label: 'Student' },
  { id: 'teacher', label: 'Teacher' },
  { id: 'office', label: 'Schedule office' },
] as const;

export type ViewId = (typeof VIEWS)[number]['id'];

/** The schedule as the office currently has it. Students and teachers see the same one. */
export interface ViewProps {
  exams: Exam[];
  original: Exam[];
  profiles: Profile[];
  settings: Settings;
  periods: Periods;
  locked: ReadonlySet<string>;
  score: Score;
}
