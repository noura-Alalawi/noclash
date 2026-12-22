import { useEffect, useMemo, useRef, useState } from 'react';
import { ImportDialog } from './ImportDialog';
import { semesterDays } from './core/booking';
import { buildProfiles, DEFAULT_SETTINGS } from './core/model';
import { examPeriods } from './core/optimize';
import { scoreSchedule } from './core/score';
import { OfficePages } from './OfficePages';
import type { PageProps } from './parts';
import { go, parseRoute, to, useHash } from './routes';
import { updateSchedule, useSchedule } from './store';
import { StudentPages } from './StudentPages';
import { TeacherPages } from './TeacherPages';

const ROLES = [
  { id: 'student', label: 'Student' },
  { id: 'teacher', label: 'Teacher' },
  { id: 'office', label: 'Schedule office' },
];

export function App() {
  const schedule = useSchedule();
  const { initial, exams, profiles } = schedule;
  const hash = useHash();
  const [first, ...page] = parseRoute(hash);
  const role = ROLES.find((r) => r.id === first)?.id ?? 'student';

  const [months, setMonths] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ href: string; message: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);

  const courses = useMemo(() => [...new Set(profiles.flatMap((p) => p.courses))].sort(), [profiles]);
  const periods = useMemo(() => examPeriods(initial), [initial]);
  const days = useMemo(() => semesterDays(initial), [initial]);
  const score = useMemo(() => scoreSchedule(exams, profiles, DEFAULT_SETTINGS), [exams, profiles]);

  useEffect(() => {
    // A new page starts at the top, and a confirmation belongs to one page only.
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
    setDone((d) => (d?.href === hash ? d : null));
  }, [hash]);

  const props: PageProps = {
    ...schedule,
    courses,
    periods,
    days,
    score,
    monthFor: (calendar, fallback) => {
      const month = months[calendar];
      return month && days.some((d) => d.startsWith(month)) ? month : fallback;
    },
    setMonth: (calendar, month) => setMonths({ ...months, [calendar]: month }),
    finish: (href, message) => {
      setDone({ href, message });
      // Show the calendar at the new date instead of the month that was open before.
      setMonths({});
      go(href);
    },
  };

  return (
    <>
      <header className="bar">
        <span className="brand">NoClash</span>
        <nav aria-label="Who are you?">
          {ROLES.map(({ id, label }) => (
            <a key={id} href={to(id)} aria-current={id === role ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
        <span className="source">{schedule.isSample ? 'Example schedule' : 'Your own schedule'}</span>
      </header>

      <main ref={main} tabIndex={-1}>
        <div role="status">{done?.href === hash && <p className="banner good">{done.message}</p>}</div>
        {role === 'student' && <StudentPages {...props} page={page} />}
        {role === 'teacher' && <TeacherPages {...props} page={page} />}
        {role === 'office' && (
          <OfficePages {...props} page={page} onImport={() => dialog.current?.showModal()} />
        )}
      </main>

      <ImportDialog
        ref={dialog}
        onLoad={(loaded, rows) => {
          updateSchedule(() => ({
            initial: loaded,
            exams: loaded,
            profiles: buildProfiles(rows),
            notices: [],
            isSample: false,
          }));
          setMonths({});
          dialog.current?.close();
        }}
      />
    </>
  );
}
