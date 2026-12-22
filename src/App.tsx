import { useMemo, useRef, useState } from 'react';
import { Calendar } from './Calendar';
import { ImportDialog } from './ImportDialog';
import { formatDate } from './core/dates';
import {
  buildProfiles,
  DEFAULT_SETTINGS,
  EXAM_TYPES,
  type Enrollment,
  type Exam,
  type ExamType,
  type Profile,
} from './core/model';
import { candidateDates, examPeriods, inPeriod, moveExam, newClashes, optimize } from './core/optimize';
import { SAMPLE_EXAMS, SAMPLE_ENROLLMENTS } from './core/sample';
import { scoreSchedule } from './core/score';
import { StudentView } from './StudentView';
import { TeacherView } from './TeacherView';
import { examName, PERIOD_NAMES, students } from './text';
import { VIEWS, type ViewId, type ViewProps } from './views';

const settings = DEFAULT_SETTINGS;
// The student example: someone with a job who takes two courses, with both finals on one day.
const SAMPLE_COURSES = ['Calculus', 'Physics'];
const SAMPLE_TEACHER_EXAM = 'Calculus-Final';
const COURSES_KEY = 'noclash.courses';

/** Courses the student chose last time, so they do not have to choose them again. */
function savedCourses(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(COURSES_KEY) ?? '[]');
    return Array.isArray(saved) ? keepKnown(saved, SAMPLE_EXAMS) : [];
  } catch {
    return [];
  }
}

const keepKnown = (courses: string[], exams: Exam[]) =>
  courses.filter((course) => exams.some((e) => e.course === course));

/** Other courses due the same day, with how many students take both. */
function sharedDay(target: Exam, all: Exam[], profiles: Profile[]) {
  return all
    .filter((a) => a.date === target.date && a.course !== target.course)
    .map((a) => ({
      name: examName(a),
      students: profiles
        .filter((p) => p.courses.includes(a.course) && p.courses.includes(target.course))
        .reduce((sum, p) => sum + p.count, 0),
    }))
    .filter((other) => other.students > 0)
    .sort((a, b) => b.students - a.students);
}

export function App() {
  const [view, setView] = useState<ViewId>('student');
  const [myCourses, setMyCourses] = useState(savedCourses);
  const [myExamId, setMyExamId] = useState(SAMPLE_TEACHER_EXAM);
  const [isSample, setIsSample] = useState(true);
  const [original, setOriginal] = useState(SAMPLE_EXAMS);
  const [enrollments, setEnrollments] = useState<Enrollment[]>(SAMPLE_ENROLLMENTS);
  /** The original schedule plus any moves made by hand. Suggestions build on this. */
  const [base, setBase] = useState(SAMPLE_EXAMS);
  const [locked, setLocked] = useState<ReadonlySet<string>>(new Set());
  const [noNewClashes, setNoNewClashes] = useState(false);
  /** The office plans one exam type at a time. */
  const [type, setType] = useState<ExamType>('Final');
  const [step, setStep] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const profiles = useMemo(() => buildProfiles(enrollments), [enrollments]);
  const studentCount = useMemo(() => profiles.reduce((sum, p) => sum + p.count, 0), [profiles]);
  const periods = useMemo(() => examPeriods(original), [original]);
  const examDays = periods[type];
  const before = useMemo(
    () => scoreSchedule(inPeriod(original, examDays), profiles, settings),
    [original, examDays, profiles],
  );
  const plans = useMemo(
    () =>
      optimize({ exams: inPeriod(base, examDays), profiles, settings, type, examDays, locked, noNewClashes }),
    [base, profiles, type, examDays, locked, noNewClashes],
  );

  const plan = plans[Math.min(step, plans.length - 1)];
  /** The whole semester with the chosen plan in place. This is what students and teachers see. */
  const current = useMemo(() => base.map((e) => plan.exams.find((p) => p.id === e.id) ?? e), [base, plan]);
  const currentScore = useMemo(() => scoreSchedule(current, profiles, settings), [current, profiles]);
  const selected = plan.exams.find((a) => a.id === selectedId) ?? null;

  /** For the selected exam: every date it could take, and the clashes that would leave. */
  const options = useMemo(() => {
    if (!selected || locked.has(selected.id)) return new Map<string, number>();
    return new Map(
      candidateDates(selected, periods[selected.type]).map((date) => [
        date,
        scoreSchedule(moveExam(plan.exams, selected.id, date), profiles, settings).clashingStudents,
      ]),
    );
  }, [selected, locked, plan, profiles, periods]);

  const changes = current.flatMap((now) => {
    const was = original.find((a) => a.id === now.id)!;
    return now.type !== type || was.date === now.date ? [] : [{ was, now }];
  });

  function load(exams: Exam[], rows: Enrollment[], sample: boolean) {
    setOriginal(exams);
    setBase(exams);
    setEnrollments(rows);
    setLocked(new Set());
    setStep(0);
    setSelectedId(null);
    setIsSample(sample);
    setType([...EXAM_TYPES].reverse().find((t) => exams.some((e) => e.type === t))!);
    setMyCourses(keepKnown(myCourses, exams));
    setMyExamId(sample ? SAMPLE_TEACHER_EXAM : exams[0].id);
  }

  function chooseCourses(courses: string[]) {
    setMyCourses(courses);
    try {
      localStorage.setItem(COURSES_KEY, JSON.stringify(courses));
    } catch {
      // Storage can be blocked. The page still works, it just forgets the courses.
    }
  }

  function moveByHand(date: string) {
    if (!selected) return;
    setBase(moveExam(current, selected.id, date));
    setStep(0);
    setSelectedId(null);
  }

  function changeType(next: ExamType) {
    // Keep the plan chosen for this type while the office works on another one.
    setBase(current);
    setType(next);
    setStep(0);
    setSelectedId(null);
  }

  function toggleLock(id: string) {
    const next = new Set(locked);
    if (!next.delete(id)) next.add(id);
    setLocked(next);
  }

  /** Stops the given exams from moving before their original date, or lifts that rule. */
  function setNoEarlier(ids: string[], on: boolean) {
    setBase(
      base.map((a) =>
        ids.includes(a.id)
          ? { ...a, earliest: on ? original.find((o) => o.id === a.id)!.date : undefined }
          : a,
      ),
    );
  }

  function reset() {
    setBase(original);
    setLocked(new Set());
    setStep(0);
    setSelectedId(null);
  }

  const now = plan.score.clashingStudents;
  const worseOff = newClashes(before, plan.score, profiles).students;

  const shared: ViewProps = {
    exams: current,
    original,
    profiles,
    settings,
    periods,
    locked,
    score: currentScore,
  };

  return (
    <div className="page">
      <header className="bar">
        <span className="brand">NoClash</span>
        <nav aria-label="Who are you?">
          {VIEWS.map(({ id, label }) => (
            <button key={id} aria-current={view === id ? 'page' : undefined} onClick={() => setView(id)}>
              {label}
            </button>
          ))}
        </nav>
        <span className="source">
          {isSample ? 'Example schedule' : `Showing your files, ${students(studentCount)}`}
        </span>
        {view === 'office' && !isSample && (
          <button className="quiet" onClick={() => load(SAMPLE_EXAMS, SAMPLE_ENROLLMENTS, true)}>
            Show the sample
          </button>
        )}
        {view === 'office' && (
          <button className="quiet" onClick={() => dialog.current?.showModal()}>
            Use your own schedule
          </button>
        )}
      </header>

      <main>
        {view === 'student' && (
          <StudentView
            {...shared}
            courses={myCourses}
            onChange={chooseCourses}
            example={isSample ? SAMPLE_COURSES : undefined}
          />
        )}
        {view === 'teacher' && <TeacherView {...shared} examId={myExamId} onChange={setMyExamId} />}
        {view === 'office' && (
          <>
            <section className="summary">
              <div className="types" role="group" aria-label="Exam type">
                {EXAM_TYPES.map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === type}
                    disabled={periods[t].length === 0}
                    onClick={() => changeType(t)}
                  >
                    {t === 'Quiz' ? 'Quizzes' : `${t}s`}
                  </button>
                ))}
              </div>
              <h1 aria-live="polite">
                {now === 0
                  ? `None of the ${studentCount} students have two exams on one day during ${PERIOD_NAMES[type]}.`
                  : `${now} of ${studentCount} students have two exams on one day during ${PERIOD_NAMES[type]}.`}
              </h1>
              <p>
                {changes.length > 0 && `It was ${before.clashingStudents} before the changes below. `}
                {worseOff > 0 && `${students(worseOff)} would get a clash they did not have before. `}
                {students(plan.score.overloadedStudents)} would need more than {settings.dailyCapacity} hours
                of study on some days.
              </p>

              <fieldset className="steps">
                <legend>How many exam dates can you change?</legend>
                {plans.map((p, k) => (
                  <button
                    key={k}
                    aria-pressed={p === plan}
                    onClick={() => {
                      setStep(k);
                      setSelectedId(null);
                    }}
                  >
                    <strong>{k === 0 ? 'None' : k}</strong>
                    <span>{students(p.score.clashingStudents)}</span>
                  </button>
                ))}
              </fieldset>
              <label className="check">
                <input
                  type="checkbox"
                  checked={base.every((a) => a.earliest)}
                  onChange={(e) =>
                    setNoEarlier(
                      base.map((a) => a.id),
                      e.target.checked,
                    )
                  }
                />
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
              {plans.length === 1 && <p>No single move improves this schedule under these rules.</p>}
            </section>

            <div className="workspace">
              <Calendar
                exams={plan.exams}
                original={original}
                examDays={examDays}
                studentCount={studentCount}
                clashesByDay={plan.score.clashesByDay}
                locked={locked}
                selected={selected}
                options={options}
                onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
                onMove={moveByHand}
              />

              <aside>
                {selected ? (
                  <section className="detail">
                    <h2>{examName(selected)}</h2>
                    <p>
                      {formatDate(selected.date)}. About {selected.studyHours} hours of study over{' '}
                      {selected.prepDays} {selected.prepDays === 1 ? 'day' : 'days'}.
                    </p>
                    <p>
                      {locked.has(selected.id)
                        ? 'This date is locked, so it will not be moved.'
                        : options.size > 0
                          ? 'Pick a highlighted day to move it there. Each one shows how many students would still have a clash.'
                          : 'There is no other day this can move to.'}
                    </p>
                    {!locked.has(selected.id) && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={Boolean(selected.earliest)}
                          onChange={(e) => setNoEarlier([selected.id], e.target.checked)}
                        />
                        Never move this one earlier
                      </label>
                    )}
                    <button onClick={() => toggleLock(selected.id)}>
                      {locked.has(selected.id) ? 'Unlock this date' : 'Lock this date'}
                    </button>
                    <button className="quiet" onClick={() => setSelectedId(null)}>
                      Close
                    </button>
                  </section>
                ) : (
                  <section>
                    <h2>{changes.length === 0 ? 'No changes yet' : 'Changes to make'}</h2>
                    {changes.length === 0 && (
                      <p>
                        Choose a number above to see the best dates to move, or select any exam to move it
                        yourself.
                      </p>
                    )}
                    <ul className="changes">
                      {changes.map(({ was, now: moved }) => {
                        const others = sharedDay(was, original, profiles);
                        return (
                          <li key={was.id}>
                            <h3>{examName(was)}</h3>
                            <p className="dates">
                              <s>{formatDate(was.date)}</s> <mark>{formatDate(moved.date)}</mark>
                            </p>
                            <p>
                              {others.length > 0
                                ? `${students(others[0].students)} also had ${others[0].name} that day.`
                                : 'Spreads study hours away from a crowded stretch.'}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                    {(changes.length > 0 || locked.size > 0 || base.some((a) => a.earliest)) && (
                      <button className="quiet" onClick={reset}>
                        Reset the whole schedule
                      </button>
                    )}
                  </section>
                )}
              </aside>
            </div>
          </>
        )}
      </main>

      <ImportDialog
        ref={dialog}
        onLoad={(exams, rows) => {
          load(exams, rows, false);
          dialog.current?.close();
        }}
      />
    </div>
  );
}
