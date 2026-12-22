import { useState } from 'react';
import { CoursePicker } from './CoursePicker';
import { formatDate, toDay } from './core/dates';
import { studyStart, toCalendarFile } from './core/ics';
import type { Exam } from './core/model';
import { suggestMove } from './core/suggest';
import { RequestMessage } from './RequestMessage';
import { describeEffect, examName, joinNames, requestMessage, students } from './text';
import type { ViewProps } from './views';

interface Props extends ViewProps {
  courses: string[];
  onChange: (courses: string[]) => void;
  /** Courses that show a clash in the sample schedule. */
  example?: string[];
}

function downloadCalendar(exams: Exam[]) {
  const url = URL.createObjectURL(new Blob([toCalendarFile(exams)], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'my-exams.ics';
  link.click();
  URL.revokeObjectURL(url);
}

export function StudentView(props: Props) {
  const { exams, original, profiles, settings, periods, locked, score, courses, onChange, example } = props;
  const [choosing, setChoosing] = useState(courses.length === 0);

  if (choosing || courses.length === 0) {
    return (
      <div className="student">
        <section className="summary">
          <h1>Which courses are you taking?</h1>
          <p>See all your exams in one list, and find out if two are on the same day.</p>
        </section>
        <CoursePicker
          all={[...new Set(exams.map((e) => e.course))].sort()}
          chosen={courses}
          onChange={(next) => {
            setChoosing(true);
            onChange(next);
          }}
          onDone={() => setChoosing(false)}
          onExample={
            example &&
            (() => {
              onChange(example);
              setChoosing(false);
            })
          }
        />
      </div>
    );
  }

  const mine = exams.filter((e) => courses.includes(e.course)).sort((a, b) => a.date.localeCompare(b.date));
  const days = [...new Set(mine.map((e) => e.date))].map((date) => ({
    date,
    exams: mine.filter((e) => e.date === date),
  }));
  const clashes = days.filter((d) => d.exams.length > 1);

  let heading = 'Your exams are all on different days.';
  if (clashes.length === 1) {
    const n = clashes[0].exams.length;
    heading = `You have ${n === 2 ? 'two' : n} exams on ${formatDate(clashes[0].date)}.`;
  } else if (clashes.length > 1) heading = `You have more than one exam on ${clashes.length} days.`;

  return (
    <div className="student">
      <section className="summary">
        <h1>{heading}</h1>
        <p>
          Your courses: {joinNames(courses)}.{' '}
          <button className="quiet" onClick={() => setChoosing(true)}>
            Change courses
          </button>
        </p>
      </section>

      {clashes.map((day) => {
        const names = joinNames(day.exams.map(examName));
        const affected = score.clashesByDay.get(toDay(day.date)) ?? 0;
        const suggestion = suggestMove({
          exams,
          movable: day.exams.filter((e) => !locked.has(e.id)),
          profiles,
          settings,
          periods,
          keepFree: courses,
        });
        const crowd = `${students(affected)} ${affected === 1 ? 'has' : 'have'} two exams that day.`;
        const text =
          suggestion && requestMessage(`I have ${names} on ${formatDate(day.date)}. ${crowd}`, suggestion);
        return (
          <section key={day.date} className="clash-card">
            <h2>
              {names}, {formatDate(day.date)}
            </h2>
            {affected > 1 && <p>You are not the only one. {crowd}</p>}
            {suggestion && text ? (
              <>
                <p className="best">
                  Best date to ask for: {examName(suggestion.exam)} on{' '}
                  <mark>{formatDate(suggestion.to)}</mark>
                </p>
                <p>You have no other exam that day. {describeEffect(suggestion)}</p>
                <RequestMessage
                  key={text}
                  text={text}
                  subject={`Request to move ${examName(suggestion.exam)}`}
                />
              </>
            ) : (
              <p>No single change fixes this day without causing more clashes for others.</p>
            )}
          </section>
        );
      })}

      <section className="exam-list">
        <div className="list-head">
          <h2>All your exams</h2>
          <button className="secondary" onClick={() => downloadCalendar(mine)}>
            Add to my calendar
          </button>
        </div>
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
                      <span>Start studying by {formatDate(studyStart(exam))}</span>
                    </p>
                  );
                })}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
