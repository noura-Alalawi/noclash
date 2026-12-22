import { useSyncExternalStore } from 'react';
import type { Notice } from './core/booking';
import { buildProfiles, type Exam, type Profile } from './core/model';
import { SAMPLE_ENROLLMENTS, SAMPLE_EXAMS } from './core/sample';

/**
 * The one schedule that students, teachers and the office share. It lives in localStorage, so
 * every window of this browser shows the same dates and updates as soon as one of them changes.
 */
export interface Schedule {
  /** Dates when the schedule was loaded. They set the exam periods and show what moved. */
  initial: Exam[];
  exams: Exam[];
  /** Groups of students. Student numbers from an imported file are never stored. */
  profiles: Profile[];
  notices: Notice[];
  isSample: boolean;
}

const KEY = 'noclash.schedule.v1';

export const sampleSchedule = (): Schedule => ({
  initial: SAMPLE_EXAMS,
  exams: SAMPLE_EXAMS,
  profiles: buildProfiles(SAMPLE_ENROLLMENTS),
  notices: [],
  isSample: true,
});

function read(): Schedule | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Schedule | null;
    return saved && Array.isArray(saved.exams) && Array.isArray(saved.profiles) ? saved : null;
  } catch {
    return null;
  }
}

let current = read() ?? sampleSchedule();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

window.addEventListener('storage', (event) => {
  // The key is null when another window clears everything.
  if (event.key !== KEY && event.key !== null) return;
  current = read() ?? sampleSchedule();
  notify();
});

/** Always starts from the latest saved schedule, so two windows cannot undo each other. */
export function updateSchedule(change: (schedule: Schedule) => Schedule) {
  current = change(read() ?? current);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage can be full or blocked. This window still works, but others will not see the change.
  }
  notify();
}

export const useSchedule = (): Schedule =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
