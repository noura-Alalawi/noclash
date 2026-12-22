import { useState } from 'react';
import { Calendar } from './Calendar';
import { CoursePicker } from './CoursePicker';
import { formatDate, toDay } from './core/dates';
import { studyStart, toCalendarFile } from './core/ics';
import { DEFAULT_SETTINGS, type Exam } from './core/model';
import { suggestMove } from './core/suggest';
import { Back, ExamChip, Legend, type PageProps } from './parts';
import { RequestMessage } from './RequestMessage';
import { go, to } from './routes';
import { describeEffect, examName, joinNames, requestMessage, students } from './text';

const KEY = 'noclash.courses';
/** Someone with a job who takes two courses, with both finals on one day. */
const EXAMPLE = ['Calculus', 'Physics'];

function savedCourses(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function downloadCalendar(exams: Exam[]) {
  const url = URL.createObjectURL(new Blob([toCalendarFile(exams)], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'my-exams.ics';
  link.click();
  URL.revokeObjectURL(url);
}

export function StudentPages({ page, ...props }: PageProps & { page: string[] }) {
  const [saved, setSaved] = useState(savedCourses);
  const chosen = saved.filter((c) => props.courses.includes(c));

  function choose(courses: string[]) {
    setSaved(courses);
    try {
      localStorage.setItem(KEY, JSON.stringify(courses));
    } catch {
      // Storage can be blocked. The page still works, it just forgets the courses.
    }
  }

  if (chosen.length === 0 || page[0] === 'courses') {
    return (
      <div className="narrow">
        <h1>Which courses are you taking?</h1>
        <p>You will get one calendar with all your exams.</p>
        <CoursePicker
          all={props.courses}
          chosen={chosen}
          onChange={(courses) => {
            // Stay on this page after the first course is ticked.
            if (page[0] !== 'courses') go(to('student', 'courses'));
            choose(courses);
          }}
          onDone={() => go(to('student'))}
          onExample={
            props.isSample
              ? () => {
                  choose(EXAMPLE);
                  go(to('student'));
                }
              : undefined
          }
        />
      </div>
    );
  }

  const mine = props.exams
    .filter((e) => chosen.includes(e.course))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (page[0] === 'day' && props.days.includes(page[1])) {
    return <StudentDay {...props} mine={mine} chosen={chosen} date={page[1]} />;
  }
  return <StudentCalendar {...props} mine={mine} chosen={chosen} />;
}

type StudentProps = PageProps & { mine: Exam[]; chosen: string[] };

function StudentCalendar({ mine, chosen, days, monthFor, setMonth }: StudentProps) {
  const dates = [...new Set(mine.map((e) => e.date))];
  const clashes = dates.filter((d) => mine.filter((e) => e.date === d).length > 1);
  const start = clashes[0] ?? dates[0] ?? days[0];

  return (
    <>
      <div className="page-head">
        <h1>Your exam calendar</h1>
        <div className="actions">
          <button className="secondary" onClick={() => downloadCalendar(mine)}>
            Add to my phone calendar
          </button>
          <a className="button secondary" href={to('student', 'courses')}>
            Change courses
          </a>
        </div>
      </div>
      <p>Your courses: {joinNames(chosen)}.</p>

      {clashes.length === 0 ? (
        <p className="banner good">Good news: you never have two exams on one day.</p>
      ) : (
        clashes.map((date) => (
          <a key={date} className="banner bad" href={to('student', 'day', date)}>
            You have two exams on {formatDate(date)}. See what you can do.
          </a>
        ))
      )}

      <Legend tones={clashes.length > 0 ? ['clash'] : []} />
      <Calendar
        days={days}
        month={monthFor('student', start.slice(0, 7))}
        onMonth={(m) => setMonth('student', m)}
        counts={(info) => info.exams.length}
        dayInfo={(date) => {
          const exams = mine.filter((e) => e.date === date);
          if (exams.length === 0) return { exams };
          const clash = exams.length > 1;
          return {
            exams,
            tone: clash ? 'clash' : undefined,
            label: clash ? `${exams.length} exams` : undefined,
            href: to('student', 'day', date),
          };
        }}
      />
      <p className="soft">Select a day to see when to start studying.</p>
    </>
  );
}

function StudentDay({ mine, chosen, date, initial, notices, exams, profiles, periods, score }: StudentProps & { date: string }) {
  const today = mine.filter((e) => e.date === date);
  const day = formatDate(date);
  const clash = today.length > 1;

  const affected = score.clashesByDay.get(toDay(date)) ?? 0;
  const crowd = `${students(affected)} ${affected === 1 ? 'has' : 'have'} two exams that day.`;
  const suggestion = clash
    ? suggestMove({ exams, movable: today, profiles, settings: DEFAULT_SETTINGS, periods, keepFree: chosen })
    : null;
  const text =
    suggestion && requestMessage(`I have ${joinNames(today.map(examName))} on ${day}. ${crowd}`, suggestion);

  return (
    <div className="narrow">
      <Back href={to('student')}>my calendar</Back>
      <h1>{day}</h1>
      {today.length === 0 && <p>You have no exam on this day.</p>}
      <ul className="exam-cards">
        {today.map((exam) => {
          const was = initial.find((e) => e.id === exam.id)?.date;
          const notice = [...notices].reverse().find((n) => n.examId === exam.id && n.to === exam.date);
          return (
            <li key={exam.id}>
              <ExamChip exam={exam} />
              <p>
                Start studying by <b>{formatDate(studyStart(exam))}</b>. Plan about {exam.studyHours} hours.
              </p>
              {was && was !== exam.date && (
                <p>
                  This exam moved from {formatDate(was)}.{notice && ` Reason: ${notice.reason}`}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {clash && (
        <section className="ask">
          <h2>You have two exams on this day</h2>
          <p>You cannot change the date yourself, but you can ask the schedule office. {crowd}</p>
          {suggestion && text ? (
            <>
              <p>
                <b>
                  Best date to ask for: {examName(suggestion.exam)} on {formatDate(suggestion.to)}.
                </b>{' '}
                {describeEffect(suggestion)}
              </p>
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
      )}
    </div>
  );
}
