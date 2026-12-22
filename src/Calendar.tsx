import type { CSSProperties } from 'react';
import { formatDate, toDay, toIso, weekday } from './core/dates';
import type { Exam } from './core/model';
import { ExamChip } from './parts';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** mine: the teacher's own exam. free: can be chosen. booked: cannot. clash: students have two exams. warn: allowed with care. */
export type Tone = 'mine' | 'free' | 'booked' | 'clash' | 'warn' | 'off';

export interface DayInfo {
  exams: Exam[];
  tone?: Tone;
  label?: string;
  href?: string;
}

interface Props {
  /** Every teaching day of the semester. They decide the months and the columns. */
  days: string[];
  month: string;
  onMonth: (month: string) => void;
  dayInfo: (date: string) => DayInfo;
  /** What the number next to each month counts. */
  counts: (info: DayInfo) => number;
}

const monthName = (month: string) =>
  new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

export function Calendar({ days, month, onMonth, dayInfo, counts }: Props) {
  const months = [...new Set(days.map((d) => d.slice(0, 7)))];
  const used = new Set(days.map((d) => weekday(toDay(d))));
  const columns = WEEKDAYS.map((_, i) => i).filter((i) => used.has(i));

  const first = toDay(`${month}-01`);
  const weeks: string[][] = [];
  for (let sunday = first - weekday(first); toIso(sunday).slice(0, 7) <= month; sunday += 7) {
    const week = columns.map((c) => toIso(sunday + c));
    if (week.some((d) => d.startsWith(month))) weeks.push(week);
  }

  return (
    <div className="calendar" style={{ '--columns': columns.length } as CSSProperties}>
      <div className="months" role="group" aria-label="Month">
        {months.map((m) => {
          const infos = days.filter((d) => d.startsWith(m)).map(dayInfo);
          const count = infos.reduce((sum, info) => sum + counts(info), 0);
          const alert = infos.some((info) => info.tone === 'clash');
          return (
            <button key={m} aria-pressed={m === month} onClick={() => onMonth(m)}>
              {monthName(m)}
              {count > 0 && <span className={alert ? 'count alert' : 'count'}>{count}</span>}
            </button>
          );
        })}
      </div>

      <div className="weekdays" aria-hidden="true">
        {columns.map((c) => (
          <span key={c}>{WEEKDAYS[c]}</span>
        ))}
      </div>
      {weeks.map((week) => (
        <div className="week" key={week[0]}>
          {week.map((date) => {
            if (!date.startsWith(month)) return <div key={date} className="day outside" />;
            const { exams, tone, label, href } = dayInfo(date);
            const className = `day ${tone ?? ''} ${exams.length === 0 && !label ? 'empty' : ''}`;
            const content = (
              <>
                <span className="day-head">
                  <b aria-hidden="true">{Number(date.slice(8))}</b>
                  <span className="full-date">{formatDate(date)}</span>
                  {label && <span className="day-label">{label}</span>}
                </span>
                {exams.map((exam) => (
                  <ExamChip key={exam.id} exam={exam} />
                ))}
              </>
            );
            return href ? (
              <a key={date} className={className} href={href}>
                {content}
              </a>
            ) : (
              <div key={date} className={className}>
                {content}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
