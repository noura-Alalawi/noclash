import { useEffect, useState } from 'react';
import { Calendar } from './Calendar';
import { blockers, book, bookableDays, sharedStudents } from './core/booking';
import { formatDate } from './core/dates';
import { EXAM_TYPES, type Exam, type ExamType } from './core/model';
import { Back, EmailList, ExamChip, Legend, type PageProps } from './parts';
import { go, to } from './routes';
import { updateSchedule } from './store';
import { examName, joinNames, students } from './text';

// Kept per window, so two windows can show two different teachers.
const KEY = 'noclash.teacher';

const savedCourse = (): string | null => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function TeacherPages({ page, ...props }: PageProps & { page: string[] }) {
  const [saved, setSaved] = useState(savedCourse);
  const course = saved && props.courses.includes(saved) ? saved : null;

  function choose(next: string) {
    setSaved(next);
    try {
      sessionStorage.setItem(KEY, next);
    } catch {
      // Storage can be blocked. The choice then lasts until the page is reloaded.
    }
    go(to('teacher'));
  }

  if (!course || page[0] === 'courses')
    return <ChooseCourse {...props} onChoose={choose} canGoBack={!!course} />;
  if (page[0] === 'messages') return <Messages {...props} course={course} />;

  const type = EXAM_TYPES.find((t) => t === page[0]);
  const date = page[1];
  if (type && bookableDays(type, props.periods, props.days).includes(date)) {
    return <BookDay key={`${type} ${date}`} {...props} course={course} type={type} date={date} />;
  }
  return <BookingCalendar {...props} course={course} type={type} />;
}

function ChooseCourse(props: PageProps & { onChoose: (course: string) => void; canGoBack: boolean }) {
  const { courses, exams, canGoBack, onChoose } = props;
  return (
    <div className="narrow">
      {canGoBack && <Back href={to('teacher')}>my calendar</Back>}
      <h1>Which course do you teach?</h1>
      <ul className="choices">
        {courses.map((course) => {
          const missing = EXAM_TYPES.filter((t) => !exams.some((e) => e.course === course && e.type === t));
          return (
            <li key={course}>
              <button onClick={() => onChoose(course)}>
                <strong>{course}</strong>
                <span>
                  {missing.length === 0 ? 'All exams have a date' : `No date yet: ${joinNames(missing)}`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BookingCalendar(props: PageProps & { course: string; type?: ExamType }) {
  const { course, exams, profiles, periods, days, notices, monthFor, setMonth } = props;
  const mine = exams.filter((e) => e.course === course).sort((a, b) => a.date.localeCompare(b.date));
  // Start with the exam that still needs a date.
  const type = props.type ?? EXAM_TYPES.find((t) => !mine.some((e) => e.type === t)) ?? 'Final';
  const own = mine.filter((e) => e.type === type);
  const allowed = new Set(bookableDays(type, periods, days));
  const unread = notices.filter((n) => n.course === course && !n.read);
  const calendar = `teacher-${course}-${type}`;
  const start = own[0]?.date ?? [...allowed][0] ?? days[0];

  return (
    <>
      <div className="page-head">
        <h1>{course}: choose your exam days</h1>
        <div className="actions">
          <a className="button secondary" href={to('teacher', 'messages')}>
            Messages{unread.length > 0 && ` (${unread.length} new)`}
          </a>
          <a className="button secondary" href={to('teacher', 'courses')}>
            Change course
          </a>
        </div>
      </div>

      {unread.length > 0 && (
        <a className="banner bad" href={to('teacher', 'messages')}>
          The schedule office changed your {joinNames([...new Set(unread.map((n) => n.type.toLowerCase()))])}.
          Read the message.
        </a>
      )}

      <h2>1. Choose the exam</h2>
      <div className="type-picker">
        {EXAM_TYPES.map((t) => {
          const dates = mine.filter((e) => e.type === t).map((e) => formatDate(e.date));
          return (
            <a
              key={t}
              className={t.toLowerCase()}
              href={to('teacher', t)}
              aria-current={t === type ? 'true' : undefined}
            >
              <strong>{t}</strong>
              <span>{dates.length > 0 ? dates.join(', ') : 'No date yet'}</span>
            </a>
          );
        })}
      </div>

      <h2>2. Choose a green day</h2>
      <Legend tones={['free', 'booked']} />
      <Calendar
        days={days}
        month={monthFor(calendar, start.slice(0, 7))}
        onMonth={(m) => setMonth(calendar, m)}
        counts={(info) => info.exams.filter((e) => e.course === course).length}
        dayInfo={(date) => {
          const dayExams = exams.filter((e) => e.date === date);
          const isMine = dayExams.some((e) => e.course === course);
          if (!allowed.has(date)) return { exams: dayExams, tone: 'off' };
          const href = to('teacher', type, date);
          const taken =
            blockers(
              course,
              date,
              dayExams.filter((e) => e.course !== course),
              profiles,
            ).length > 0;
          if (isMine) return { exams: dayExams, tone: taken ? 'booked' : 'mine', label: 'Your exam', href };
          return { exams: dayExams, tone: taken ? 'booked' : 'free', label: taken ? 'Booked' : 'Free', href };
        }}
      />
    </>
  );
}

function BookDay(props: PageProps & { course: string; type: ExamType; date: string }) {
  const { course, type, date, exams, profiles, finish } = props;
  const back = to('teacher', type);
  const own = exams.filter((e) => e.course === course && e.type === type);
  const here = exams.find((e) => e.course === course && e.date === date);
  const taken = blockers(
    course,
    date,
    exams.filter((e) => e.course !== course),
    profiles,
  );
  const others = exams.filter((e) => e.date === date && e.course !== course);
  /** A course has one midterm and one final, but it can have many quizzes. */
  const [replaces, setReplaces] = useState<string | undefined>(own[0]?.id);
  const [failed, setFailed] = useState(false);
  const day = formatDate(date);

  function confirm() {
    let booked = false;
    updateSchedule((s) => {
      const id = `${course}-${type}-${Date.now()}`;
      const next = book(s.exams, s.profiles, { id, course, type, date, replaces });
      booked = next !== null;
      return next ? { ...s, exams: next } : s;
    });
    if (booked)
      finish(back, `Your ${course} ${type} is on ${day}. Students and other teachers can see it now.`);
    else setFailed(true);
  }

  function cancel(exam: Exam) {
    updateSchedule((s) => ({ ...s, exams: s.exams.filter((e) => e.id !== exam.id) }));
    finish(back, `${examName(exam)} on ${day} is cancelled. The day is free again.`);
  }

  if (here) {
    return (
      <div className="narrow">
        <Back href={back}>the calendar</Back>
        <h1>
          Your {examName(here)} is on {day}.
        </h1>
        {taken.length > 0 && (
          <div className="banner bad">
            {taken.map((b) => (
              <p key={b.exam.id}>
                {students(b.students)} also {b.students === 1 ? 'has' : 'have'} {examName(b.exam)} this day.
              </p>
            ))}
          </div>
        )}
        <p>To move it, go back and choose a green day.</p>
        <button className="danger" onClick={() => cancel(here)}>
          Cancel this exam date
        </button>
      </div>
    );
  }

  if (taken.length > 0 || failed) {
    return (
      <div className="narrow">
        <Back href={back}>the calendar</Back>
        <h1>{day} is booked.</h1>
        <ul className="exam-cards">
          {taken.map((b) => (
            <li key={b.exam.id}>
              <ExamChip exam={b.exam} />
              <p>
                {students(b.students)} {b.students === 1 ? 'takes' : 'take'} both {b.exam.course} and {course}
                .
              </p>
            </li>
          ))}
        </ul>
        <p>They would have two exams on this day, so NoClash does not let you book it. Choose a green day.</p>
      </div>
    );
  }

  return (
    <div className="narrow">
      <Back href={back}>the calendar</Back>
      <h1>
        Book your {course} {type} on {day}?
      </h1>
      <p>
        None of your {students(sharedStudents(course, course, profiles))} have another exam this day.
        {others.length > 0 &&
          ` ${joinNames(others.map(examName))} is also on this day, but for other students.`}
      </p>
      {type === 'Quiz' && own.length > 0 ? (
        <fieldset className="radios">
          <legend>What do you want to do?</legend>
          {own.map((e) => (
            <label key={e.id}>
              <input
                type="radio"
                name="quiz"
                checked={replaces === e.id}
                onChange={() => setReplaces(e.id)}
              />
              Move the quiz from {formatDate(e.date)}
            </label>
          ))}
          <label>
            <input
              type="radio"
              name="quiz"
              checked={replaces === undefined}
              onChange={() => setReplaces(undefined)}
            />
            Add another quiz
          </label>
        </fieldset>
      ) : (
        own.length > 0 && <p>This moves it from {formatDate(own[0].date)}.</p>
      )}
      <button onClick={confirm}>Book this day</button>
    </div>
  );
}

function Messages({ course, notices }: PageProps & { course: string }) {
  const mine = notices.filter((n) => n.course === course);
  const unread = mine.some((n) => !n.read);
  useEffect(() => {
    if (!unread) return;
    updateSchedule((s) => ({
      ...s,
      notices: s.notices.map((n) => (n.course === course ? { ...n, read: true } : n)),
    }));
  }, [unread, course]);

  return (
    <div className="narrow">
      <Back href={to('teacher')}>my calendar</Back>
      <h1>Messages for the {course} teacher</h1>
      <EmailList
        notices={mine}
        empty="No messages. If the schedule office changes one of your exams, you will see it here."
      />
    </div>
  );
}
