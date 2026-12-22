import { formatDate } from './core/dates';
import { studentsBusyOn, suggestMove } from './core/suggest';
import { RequestMessage } from './RequestMessage';
import { describeEffect, examName, joinNames, requestMessage, students } from './text';
import type { ViewProps } from './views';

interface Props extends ViewProps {
  examId: string;
  onChange: (id: string) => void;
}

export function TeacherView({ exams, profiles, settings, examDays, locked, score, examId, onChange }: Props) {
  const exam = exams.find((e) => e.id === examId) ?? exams[0];
  const total = profiles.filter((p) => p.courses.includes(exam.course)).reduce((sum, p) => sum + p.count, 0);
  const busy = studentsBusyOn(exam.date, exam, exams, profiles);
  const sameDay = exams.filter((e) => e.id !== exam.id && e.date === exam.date);
  const isLocked = locked.has(exam.id);
  const suggestion = isLocked
    ? null
    : suggestMove({ exams, movable: [exam], profiles, settings, examDays });

  const problem =
    `I teach ${exam.course}. ${busy} of my ${students(total)} ${busy === 1 ? 'has' : 'have'} ` +
    `another exam on ${formatDate(exam.date)}, the same day as ${examName(exam)}.`;
  const text = suggestion && requestMessage(problem, suggestion, score.clashingStudents);

  return (
    <>
      <section className="summary">
        <h1 aria-live="polite">
          {busy === 0
            ? `None of your ${students(total)} have another exam that day.`
            : `${busy} of your ${students(total)} ${busy === 1 ? 'has' : 'have'} another exam that day.`}
        </h1>
        <label className="picker">
          Your exam
          <select value={exam.id} onChange={(e) => onChange(e.target.value)}>
            {[...exams]
              .sort((a, b) => examName(a).localeCompare(examName(b)))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {examName(e)}
                </option>
              ))}
          </select>
        </label>
        <p>
          It is on {formatDate(exam.date)}
          {sameDay.length > 0 ? `, the same day as ${joinNames(sameDay.map(examName))}.` : '.'}
        </p>
      </section>

      <div className="workspace wide-side">
        <section>
          <h2>How each day would work for your students</h2>
          <ul className="day-bars">
            {examDays.map((date) => {
              const count = studentsBusyOn(date, exam, exams, profiles);
              return (
                <li key={date}>
                  <span>{formatDate(date)}</span>
                  <span className="track" aria-hidden="true">
                    <i style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
                  </span>
                  <span>{count === 0 ? 'Free for everyone' : `${students(count)} busy`}</span>
                  <span>
                    {date === exam.date && <b>Now</b>}
                    {date === suggestion?.to && <mark>Suggested</mark>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <aside>
          <section>
            <h2>{suggestion ? 'Suggested change' : 'No change suggested'}</h2>
            {suggestion && text ? (
              <>
                <p>
                  Move {examName(exam)} to <mark>{formatDate(suggestion.to)}</mark>. NoClash looks at every
                  student in the schedule, so this may not be the emptiest day for your course alone.
                </p>
                <p>{describeEffect(suggestion, score.clashingStudents)}</p>
                <RequestMessage key={text} text={text} />
              </>
            ) : (
              <p>
                {isLocked
                  ? 'The schedule office locked this exam, so its date cannot change.'
                  : 'Moving this exam would not make the full schedule better.'}
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
