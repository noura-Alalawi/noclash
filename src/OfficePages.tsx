import { useMemo, useState } from 'react';
import { Calendar } from './Calendar';
import { blockers, bookableDays, changeDates, sharedStudents, type Notice } from './core/booking';
import { formatDate, toDay } from './core/dates';
import { DEFAULT_SETTINGS, EXAM_TYPES, type Exam, type ExamType } from './core/model';
import { inPeriod, moveExam, newClashes, optimize, type Move } from './core/optimize';
import { scoreSchedule } from './core/score';
import { Back, Email, EmailList, ExamChip, Legend, type PageProps } from './parts';
import { to } from './routes';
import { sampleSchedule, updateSchedule } from './store';
import { examName, joinNames, PERIOD_NAMES, students } from './text';

const settings = DEFAULT_SETTINGS;
const REASONS = [
  'Too many students had two exams on the same day.',
  'Students told us about a problem with this day.',
  'The room is not available on this day.',
];

export function OfficePages({
  page,
  onImport,
  ...props
}: PageProps & { page: string[]; onImport: () => void }) {
  const [name, value, date] = page;
  if (name === 'day' && props.days.includes(value)) return <OfficeDay {...props} date={value} />;
  if (name === 'sent') return <Sent {...props} />;
  if (name === 'fix') return <Fix {...props} type={EXAM_TYPES.find((t) => t === value) ?? 'Final'} />;

  const exam = name === 'exam' && props.exams.find((e) => e.id === value);
  if (exam) {
    const allowed = bookableDays(exam.type, props.periods, props.days);
    return date && date !== exam.date && allowed.includes(date) ? (
      <ConfirmChange key={`${exam.id} ${date}`} {...props} exam={exam} date={date} />
    ) : (
      <ChooseDay {...props} exam={exam} allowed={allowed} />
    );
  }
  return <Overview {...props} onImport={onImport} />;
}

function Overview(props: PageProps & { onImport: () => void }) {
  const { exams, profiles, days, score, notices, isSample, monthFor, setMonth, onImport } = props;
  const total = profiles.reduce((sum, p) => sum + p.count, 0);
  const clashDays = days.filter((d) => (score.clashesByDay.get(toDay(d)) ?? 0) > 0);

  return (
    <>
      <div className="page-head">
        <h1>All exams this semester</h1>
        <div className="actions">
          {clashDays.length > 0 && (
            <a className="button" href={to('office', 'fix')}>
              Fix the clashes
            </a>
          )}
          <a className="button secondary" href={to('office', 'sent')}>
            Sent messages ({notices.length})
          </a>
        </div>
      </div>

      {clashDays.length > 0 ? (
        <p className="banner bad">
          {score.clashingStudents} of {total} students have two exams on one day. The red days show where.
        </p>
      ) : (
        <p className="banner good">No student has two exams on one day.</p>
      )}

      <Legend tones={['clash']} />
      <Calendar
        days={days}
        month={monthFor('office', (clashDays[0] ?? days[0]).slice(0, 7))}
        onMonth={(m) => setMonth('office', m)}
        counts={(info) => info.exams.length}
        dayInfo={(date) => {
          const dayExams = exams.filter((e) => e.date === date);
          const clashing = score.clashesByDay.get(toDay(date)) ?? 0;
          return {
            exams: dayExams,
            tone: clashing > 0 ? 'clash' : undefined,
            label: clashing > 0 ? students(clashing) : undefined,
            href: dayExams.length > 0 ? to('office', 'day', date) : undefined,
          };
        }}
      />
      <p className="soft">Select a day to change an exam.</p>

      <p className="actions">
        <button className="quiet" onClick={onImport}>
          Use your own schedule
        </button>
        <button
          className="quiet"
          onClick={() => {
            if (window.confirm('This removes all changes and messages and loads the example. Continue?')) {
              updateSchedule(sampleSchedule);
            }
          }}
        >
          {isSample ? 'Start the example again' : 'Show the example'}
        </button>
      </p>
    </>
  );
}

function OfficeDay({ date, exams, profiles }: PageProps & { date: string }) {
  const today = exams.filter((e) => e.date === date);
  return (
    <div className="narrow">
      <Back href={to('office')}>the calendar</Back>
      <h1>{formatDate(date)}</h1>
      {today.length === 0 && <p>There are no exams on this day.</p>}
      <ul className="exam-cards">
        {today.map((exam) => {
          const clashes = blockers(
            exam.course,
            date,
            today.filter((e) => e.id !== exam.id),
            profiles,
          );
          return (
            <li key={exam.id}>
              <ExamChip exam={exam} />
              <p>{students(sharedStudents(exam.course, exam.course, profiles))} in this course.</p>
              {clashes.map((c) => (
                <p key={c.exam.id} className="bad-text">
                  {students(c.students)} also {c.students === 1 ? 'has' : 'have'} {examName(c.exam)} this day.
                </p>
              ))}
              <a className="button secondary" href={to('office', 'exam', exam.id)}>
                Change the date
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ChooseDay(props: PageProps & { exam: Exam; allowed: string[] }) {
  const { exam, allowed, exams, days, monthFor, setMonth } = props;
  const others = exams.filter((e) => e.id !== exam.id);
  const calendar = `office-${exam.id}`;
  return (
    <>
      <Back href={to('office', 'day', exam.date)}>{formatDate(exam.date)}</Back>
      <h1>Choose a new day for {examName(exam)}</h1>
      <p>It is on {formatDate(exam.date)} now. Green days have no clash for its students.</p>
      <Legend tones={['free', 'warn']} />
      <Calendar
        days={days}
        month={monthFor(calendar, exam.date.slice(0, 7))}
        onMonth={(m) => setMonth(calendar, m)}
        counts={() => 0}
        dayInfo={(date) => {
          const dayExams = exams.filter((e) => e.date === date);
          if (date === exam.date) return { exams: dayExams, label: 'Now' };
          if (!allowed.includes(date)) return { exams: dayExams, tone: 'off' };
          const affected = studentsBusy(exam, date, others, props);
          return {
            exams: dayExams,
            tone: affected > 0 ? 'warn' : 'free',
            label: affected > 0 ? `${students(affected)} busy` : 'Free',
            href: to('office', 'exam', exam.id, date),
          };
        }}
      />
    </>
  );
}

/** Students of one exam who have at least one other exam on a date, each counted once. */
function studentsBusy(exam: Exam, date: string, others: Exam[], { profiles }: Pick<PageProps, 'profiles'>) {
  const courses = others.filter((e) => e.date === date).map((e) => e.course);
  return profiles
    .filter((p) => p.courses.includes(exam.course) && p.courses.some((c) => courses.includes(c)))
    .reduce((sum, p) => sum + p.count, 0);
}

function ConfirmChange(props: PageProps & { exam: Exam; date: string }) {
  const { exam, date, exams, profiles, periods, days, score } = props;
  const [swapWith, setSwapWith] = useState<string | null>(null);

  // A swap only makes sense if the other exam may be held on this exam's day.
  const partners = exams.filter(
    (e) => e.date === date && bookableDays(e.type, periods, days).includes(exam.date),
  );
  const partner = partners.find((e) => e.id === swapWith);
  const moves: Move[] = [{ id: exam.id, from: exam.date, to: date }];
  if (partner) moves.push({ id: partner.id, from: date, to: exam.date });

  const after = scoreSchedule(
    moves.reduce((list, m) => moveExam(list, m.id, m.to), exams),
    profiles,
    settings,
  );
  const added = newClashes(score, after, profiles).students;

  return (
    <div className="narrow">
      <Back href={to('office', 'exam', exam.id)}>choose another day</Back>
      <h1>
        Move {examName(exam)} to {formatDate(date)}?
      </h1>
      {partners.length > 0 && (
        <fieldset className="radios">
          <legend>There is already an exam on this day</legend>
          <label>
            <input type="radio" name="swap" checked={!partner} onChange={() => setSwapWith(null)} />
            Only move {examName(exam)}
          </label>
          {partners.map((e) => (
            <label key={e.id}>
              <input
                type="radio"
                name="swap"
                checked={partner?.id === e.id}
                onChange={() => setSwapWith(e.id)}
              />
              Swap days with {examName(e)}
            </label>
          ))}
        </fieldset>
      )}
      <p
        className={`banner ${after.clashingStudents > score.clashingStudents ? 'bad' : added === 0 ? 'good' : ''}`}
      >
        Students with two exams on one day: {score.clashingStudents} now, {after.clashingStudents} after this
        change.
        {added > 0 && ` ${students(added)} would get a new clash.`}
      </p>
      <SendChanges {...props} moves={moves} back={to('office', 'day', date)} />
    </div>
  );
}

function SendChanges(props: PageProps & { moves: Move[]; back: string }) {
  const { moves, exams, back, finish } = props;
  const [reason, setReason] = useState(REASONS[0]);
  const [failed, setFailed] = useState(false);
  const preview: Notice[] = changeDates(exams, moves, reason.trim(), '')?.notices ?? [];
  const teachers = [...new Set(preview.map((n) => n.course))];

  return (
    <form
      className="send"
      onSubmit={(event) => {
        event.preventDefault();
        let sent = false;
        updateSchedule((s) => {
          const result = changeDates(s.exams, moves, reason.trim(), new Date().toISOString());
          sent = result !== null;
          return result ? { ...s, exams: result.exams, notices: [...s.notices, ...result.notices] } : s;
        });
        if (!sent) return setFailed(true);
        const people = `${joinNames(teachers)} ${teachers.length === 1 ? 'teacher' : 'teachers'}`;
        finish(back, `Date changed and message sent to the ${people}. Students can see the new date now.`);
      }}
    >
      <label className="field">
        Why are you changing it?
        <input
          type="text"
          required
          pattern=".*\S.*"
          value={reason}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <div className="reasons">
        {REASONS.map((r) => (
          <button key={r} type="button" aria-pressed={r === reason} onClick={() => setReason(r)}>
            {r}
          </button>
        ))}
      </div>
      <h2>
        {preview.length === 1 ? 'This message will be sent' : `These ${preview.length} messages will be sent`}
      </h2>
      <div className="previews">
        {preview.map((notice) => (
          <Email key={notice.examId} notice={notice} />
        ))}
      </div>
      {failed && (
        <p className="error" role="alert">
          Someone changed one of these exams in another window. Go back and choose again.
        </p>
      )}
      <button type="submit">
        {preview.length === 1 ? 'Change the date and send' : 'Change the dates and send'}
      </button>
    </form>
  );
}

function Fix(props: PageProps & { type: ExamType }) {
  const { type, exams, profiles, periods } = props;
  const [wanted, setWanted] = useState<number | null>(null);
  const [onlyLater, setOnlyLater] = useState(false);
  const [noNewClashes, setNoNewClashes] = useState(false);
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());

  const examDays = periods[type];
  const plans = useMemo(() => {
    if (examDays.length === 0) return [];
    const list = inPeriod(exams, examDays).map((e) => ({ ...e, earliest: onlyLater ? e.date : undefined }));
    return optimize({ exams: list, profiles, settings, type, examDays, locked: kept, noNewClashes });
  }, [exams, profiles, type, examDays, onlyLater, noNewClashes, kept]);

  const count = Math.min(wanted ?? plans.length - 1, plans.length - 1);
  const plan = plans[count];
  const start = plans[0];
  const added = plan ? newClashes(start.score, plan.score, profiles).students : 0;

  return (
    <div className="narrow">
      <Back href={to('office')}>the calendar</Back>
      <h1>Fix the clashes</h1>
      <p>NoClash looks for the fewest dates to change.</p>
      <div className="type-picker">
        {EXAM_TYPES.map((t) => (
          <a
            key={t}
            className={t.toLowerCase()}
            href={to('office', 'fix', t)}
            aria-current={t === type ? 'true' : undefined}
            onClick={() => setWanted(null)}
          >
            <strong>{t === 'Quiz' ? 'Quizzes' : `${t}s`}</strong>
          </a>
        ))}
      </div>

      {!plan || start.score.clashingStudents === 0 ? (
        <p className="banner good">No student has two exams on one day during {PERIOD_NAMES[type]}.</p>
      ) : (
        <>
          <fieldset className="steps">
            <legend>How many dates can you change?</legend>
            {plans.map((p, k) => (
              <button key={k} aria-pressed={k === count} onClick={() => setWanted(k)}>
                <strong>{k === 0 ? 'None' : k}</strong>
                <span>{students(p.score.clashingStudents)} with a clash</span>
              </button>
            ))}
          </fieldset>
          <label className="check">
            <input type="checkbox" checked={onlyLater} onChange={(e) => setOnlyLater(e.target.checked)} />
            Only move exams later, never earlier
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={noNewClashes}
              onChange={(e) => setNoNewClashes(e.target.checked)}
            />
            Do not give any student a new clash
          </label>

          {kept.size > 0 && (
            <p>
              Not moving {joinNames(exams.filter((e) => kept.has(e.id)).map(examName))}.{' '}
              <button className="quiet" onClick={() => setKept(new Set())}>
                Allow all exams to move
              </button>
            </p>
          )}

          {plans.length === 1 && <p>No single move improves this schedule under these rules.</p>}
          {plan.moves.length > 0 && (
            <>
              <h2>Changes</h2>
              <ul className="exam-cards">
                {plan.moves.map((move) => (
                  <li key={move.id}>
                    <ExamChip exam={exams.find((e) => e.id === move.id)!} />
                    <p>
                      From {formatDate(move.from)} to <b>{formatDate(move.to)}</b>
                    </p>
                    <button className="quiet" onClick={() => setKept(new Set([...kept, move.id]))}>
                      Do not move this one
                    </button>
                  </li>
                ))}
              </ul>
              {added > 0 && (
                <p className="banner bad">{students(added)} would get a clash they do not have now.</p>
              )}
              <SendChanges {...props} moves={plan.moves} back={to('office')} />
            </>
          )}
        </>
      )}
    </div>
  );
}

const Sent = ({ notices }: PageProps) => (
  <div className="narrow">
    <Back href={to('office')}>the calendar</Back>
    <h1>Sent messages</h1>
    <EmailList notices={notices} empty="You have not changed any exam dates yet." />
  </div>
);
