import { formatDate, toDay, toIso } from './core/dates';
import { suggestMove } from './core/suggest';
import { RequestMessage } from './RequestMessage';
import { describeEffect, examName, joinNames, requestMessage, students } from './text';
import type { ViewProps } from './views';

interface Props extends ViewProps {
  courses: string[];
  onChange: (courses: string[]) => void;
}

export function StudentView({ exams, original, profiles, settings, examDays, locked, score, courses, onChange }: Props) {
  const allCourses = [...new Set(exams.map((e) => e.course))].sort();
  const mine = exams.filter((e) => courses.includes(e.course));
  const days = [...new Set(mine.map((e) => e.date))]
    .sort()
    .map((date) => ({ date, exams: mine.filter((e) => e.date === date) }));
  const clashes = days.filter((d) => d.exams.length > 1);

  let heading = 'Your exams are all on different days.';
  if (courses.length === 0) heading = 'Choose your courses to see your exams.';
  else if (clashes.length === 1) {
    const n = clashes[0].exams.length;
    heading = `You have ${n === 2 ? 'two' : n} exams on ${formatDate(clashes[0].date)}.`;
  } else if (clashes.length > 1) heading = `You have more than one exam on ${clashes.length} days.`;

  const toggle = (course: string) =>
    onChange(courses.includes(course) ? courses.filter((c) => c !== course) : [...courses, course]);

  return (
    <>
      <section className="summary">
        <h1 aria-live="polite">{heading}</h1>
        <fieldset className="chips">
          <legend>Your courses</legend>
          {allCourses.map((course) => (
            <label key={course}>
              <input type="checkbox" checked={courses.includes(course)} onChange={() => toggle(course)} />
              {course}
            </label>
          ))}
        </fieldset>
      </section>

      <div className="workspace wide-side">
        <section>
          {days.length > 0 && <h2>Your exams</h2>}
          <ol className="agenda">
            {days.map((day) => (
              <li key={day.date} className={day.exams.length > 1 ? 'clash' : ''}>
                <strong>{formatDate(day.date)}</strong>
                <div>
                  {day.exams.map((exam) => {
                    const was = original.find((o) => o.id === exam.id)!.date;
                    return (
                      <p key={exam.id}>
                        <b>{examName(exam)}</b>
                        {was !== exam.date && <mark>Moved from {formatDate(was)}</mark>}
                        <span>
                          Start studying by {formatDate(toIso(toDay(exam.date) - exam.prepDays))}, about{' '}
                          {exam.studyHours} hours in total
                        </span>
                      </p>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <aside>
          {clashes.map((day) => {
            const names = joinNames(day.exams.map(examName));
            const affected = score.clashesByDay.get(toDay(day.date)) ?? 0;
            const suggestion = suggestMove({
              exams,
              movable: day.exams.filter((e) => !locked.has(e.id)),
              profiles,
              settings,
              examDays,
              keepFree: courses,
            });
            const problem =
              `I have ${names} on ${formatDate(day.date)}. ` +
              `${students(affected)} ${affected === 1 ? 'has' : 'have'} two exams that day.`;
            const text = suggestion && requestMessage(problem, suggestion, score.clashingStudents);
            return (
              <section key={day.date}>
                <h2>
                  {affected > 1 ? `${affected} students have this problem` : 'Ask for a change'}
                </h2>
                {suggestion && text ? (
                  <>
                    <p>
                      The best single change is to move {examName(suggestion.exam)} to{' '}
                      <mark>{formatDate(suggestion.to)}</mark>.
                    </p>
                    <p>{describeEffect(suggestion, score.clashingStudents)}</p>
                    <RequestMessage key={text} text={text} />
                  </>
                ) : (
                  <p>No single change fixes {formatDate(day.date)} without causing more clashes for others.</p>
                )}
              </section>
            );
          })}
        </aside>
      </div>
    </>
  );
}
