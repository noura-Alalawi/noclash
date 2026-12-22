import type { CSSProperties } from 'react';
import { formatDate, toDay, toIso, weekday } from './core/dates';
import type { Exam } from './core/model';

const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface Props {
  exams: Exam[];
  original: Exam[];
  examDays: string[];
  studentCount: number;
  clashesByDay: Map<number, number>;
  locked: ReadonlySet<string>;
  selected: Exam | null;
  /** Dates the selected exam could take -> students who would still clash. */
  options: Map<string, number>;
  onSelect: (id: string) => void;
  onMove: (date: string) => void;
}

export function Calendar(props: Props) {
  const { exams, original, examDays, studentCount, clashesByDay, locked, selected, options } = props;

  // Hide weekdays without exams, so the grid fits both Sunday and Monday week starts.
  const used = new Set(examDays.map((date) => weekday(toDay(date))));
  const columns = NAMES.map((_, i) => i).filter((i) => used.has(i));
  const first = toDay(examDays[0]);
  const last = toDay(examDays[examDays.length - 1]);
  const firstSunday = first - weekday(first);
  const weeks = Math.floor((last - firstSunday) / 7) + 1;

  return (
    <div className="calendar" style={{ '--columns': columns.length } as CSSProperties}>
      <div className="weekdays" aria-hidden="true">
        {columns.map((c) => (
          <span key={c}>{NAMES[c]}</span>
        ))}
      </div>
      {Array.from({ length: weeks }, (_, w) => (
        <div className="week" key={w}>
          {columns.map((c) => {
            const day = firstSunday + w * 7 + c;
            const iso = toIso(day);
            const clashing = clashesByDay.get(day) ?? 0;
            const option = options.get(iso);
            const outside = day < first || day > last;
            return (
              <div
                key={c}
                className={`day${option !== undefined ? ' open' : ''}${outside ? ' outside' : ''}`}
                role="group"
                aria-label={`${formatDate(iso)}, ${clashing} students with a clash`}
              >
                <div className="pressure" style={{ height: `${(clashing / studentCount) * 100}%` }} />
                <div className="day-head">
                  <span>{formatDate(iso).replace(/^\w+,? /, '')}</span>
                  {clashing > 0 && <b>{clashing}</b>}
                </div>
                {exams
                  .filter((a) => a.date === iso)
                  .map((a) => {
                    const moved = original.find((o) => o.id === a.id)!.date !== a.date;
                    return (
                      <button
                        key={a.id}
                        className={`item${moved ? ' moved' : ''}`}
                        aria-pressed={selected?.id === a.id}
                        onClick={() => props.onSelect(a.id)}
                      >
                        <strong>{a.course}</strong>
                        <span>
                          {a.title}
                          {locked.has(a.id) && ', locked'}
                        </span>
                      </button>
                    );
                  })}
                {option !== undefined && (
                  <button className="move-here" onClick={() => props.onMove(iso)}>
                    Move here, {option} left
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
      <p className="key">
        <i /> The red level shows the share of students with two exams that day.
      </p>
    </div>
  );
}
