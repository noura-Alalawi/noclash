import type { CSSProperties } from 'react';
import { formatDate, toDay, toIso, weekday } from './core/dates';
import type { Assessment } from './core/model';

const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface Props {
  assessments: Assessment[];
  original: Assessment[];
  range: { first: number; last: number };
  studentCount: number;
  clashesByDay: Map<number, number>;
  locked: ReadonlySet<string>;
  selected: Assessment | null;
  /** Dates the selected assessment could take -> students who would still clash. */
  options: Map<string, number>;
  onSelect: (id: string) => void;
  onMove: (date: string) => void;
}

export function Calendar(props: Props) {
  const { assessments, original, range, studentCount, clashesByDay, locked, selected, options } = props;

  // Hide weekdays nobody teaches on, so the grid fits both Sunday and Monday week starts.
  const used = new Set(original.flatMap((a) => [...a.meetingDays, weekday(toDay(a.date))]));
  const columns = NAMES.map((_, i) => i).filter((i) => used.has(i));
  const firstSunday = range.first - weekday(range.first);
  const weeks = Math.floor((range.last - firstSunday) / 7) + 1;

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
            const outside = day < range.first || day > range.last;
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
                {assessments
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
                    Move here, {option} clash
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
      <p className="key">
        <i /> The red level shows the share of students with two assessments that day.
      </p>
    </div>
  );
}
