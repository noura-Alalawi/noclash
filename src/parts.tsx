import type { Notice } from './core/booking';
import { formatDate } from './core/dates';
import { EXAM_TYPES, type Exam, type Profile } from './core/model';
import type { Periods } from './core/optimize';
import type { Score } from './core/score';
import type { Schedule } from './store';
import { noticeEmail } from './text';

/** What every page needs. Worked out once in App. */
export interface PageProps extends Schedule {
  profiles: Profile[];
  courses: string[];
  periods: Periods;
  days: string[];
  score: Score;
  /** Remembers the open month of each calendar, so "Back" returns to the same place. */
  monthFor: (calendar: string, fallback: string) => string;
  setMonth: (calendar: string, month: string) => void;
  /** Goes to a page and shows a short confirmation there. */
  finish: (href: string, message: string) => void;
}

export const Back = ({ href, children }: { href: string; children: string }) => (
  <a className="back" href={href}>
    <span aria-hidden="true">←</span> Back to {children}
  </a>
);

export const ExamChip = ({ exam }: { exam: Exam }) => (
  <span className={`chip ${exam.type.toLowerCase()}`}>
    <strong>{exam.course}</strong> <span>{exam.type}</span>
  </span>
);

const TONES = {
  free: 'Free, you can choose it',
  booked: 'Booked',
  clash: 'Two exams on one day',
  warn: 'Some students would have two exams',
};

export const Legend = ({ tones }: { tones: (keyof typeof TONES)[] }) => (
  <ul className="legend" aria-label="What the colours mean">
    {tones.map((tone) => (
      <li key={tone}>
        <i className={tone} /> {TONES[tone]}
      </li>
    ))}
    {EXAM_TYPES.map((type) => (
      <li key={type}>
        <i className={type.toLowerCase()} /> {type}
      </li>
    ))}
  </ul>
);

export function Email({ notice }: { notice: Notice }) {
  const { subject, body } = noticeEmail(notice);
  return (
    <article className="email">
      <p>
        <b>To:</b> {notice.course} teacher
      </p>
      <p>
        <b>Subject:</b> {subject}
      </p>
      <p className="email-body">{body}</p>
    </article>
  );
}

export const EmailList = ({ notices, empty }: { notices: Notice[]; empty: string }) =>
  notices.length === 0 ? (
    <p>{empty}</p>
  ) : (
    <ul className="emails">
      {[...notices].reverse().map((notice) => {
        const { subject, body } = noticeEmail(notice);
        const mail = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
        return (
          <li key={notice.id}>
            <p className="soft">Sent {formatDate(notice.sentAt.slice(0, 10))}</p>
            <Email notice={notice} />
            <a href={mail}>Open in my email app</a>
          </li>
        );
      })}
    </ul>
  );
