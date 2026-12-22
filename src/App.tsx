import { useMemo, useRef, useState } from 'react';
import { Calendar } from './Calendar';
import { ImportDialog } from './ImportDialog';
import { formatDate } from './core/dates';
import { buildProfiles, DEFAULT_SETTINGS, type Assessment, type Enrollment, type Profile } from './core/model';
import { candidateDates, moveAssessment, optimize, scheduleRange } from './core/optimize';
import { SAMPLE_ASSESSMENTS, SAMPLE_ENROLLMENTS } from './core/sample';
import { scoreSchedule } from './core/score';

const settings = DEFAULT_SETTINGS;

/** Other courses due the same day, with how many students take both. */
function sharedDay(target: Assessment, all: Assessment[], profiles: Profile[]) {
  return all
    .filter((a) => a.date === target.date && a.course !== target.course)
    .map((a) => ({
      name: `${a.course} ${a.title}`,
      students: profiles
        .filter((p) => p.courses.includes(a.course) && p.courses.includes(target.course))
        .reduce((sum, p) => sum + p.count, 0),
    }))
    .filter((other) => other.students > 0)
    .sort((a, b) => b.students - a.students);
}

export function App() {
  const [isSample, setIsSample] = useState(true);
  const [original, setOriginal] = useState(SAMPLE_ASSESSMENTS);
  const [enrollments, setEnrollments] = useState<Enrollment[]>(SAMPLE_ENROLLMENTS);
  /** The original schedule plus any moves made by hand. Suggestions build on this. */
  const [base, setBase] = useState(SAMPLE_ASSESSMENTS);
  const [locked, setLocked] = useState<ReadonlySet<string>>(new Set());
  const [step, setStep] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const profiles = useMemo(() => buildProfiles(enrollments), [enrollments]);
  const studentCount = useMemo(() => profiles.reduce((sum, p) => sum + p.count, 0), [profiles]);
  const range = useMemo(() => scheduleRange(original), [original]);
  const before = useMemo(() => scoreSchedule(original, profiles, settings), [original, profiles]);
  const plans = useMemo(
    () => optimize({ assessments: base, profiles, settings, locked }),
    [base, profiles, locked],
  );

  const plan = plans[Math.min(step, plans.length - 1)];
  const selected = plan.assessments.find((a) => a.id === selectedId) ?? null;

  /** For the selected assessment: every date it could take, and the clashes that would leave. */
  const options = useMemo(() => {
    if (!selected || locked.has(selected.id)) return new Map<string, number>();
    return new Map(
      candidateDates(selected, range, settings).map((date) => [
        date,
        scoreSchedule(moveAssessment(plan.assessments, selected.id, date), profiles, settings)
          .clashingStudents,
      ]),
    );
  }, [selected, locked, plan, profiles, range]);

  const changes = plan.assessments.flatMap((now) => {
    const was = original.find((a) => a.id === now.id)!;
    return was.date === now.date ? [] : [{ was, now }];
  });

  function load(assessments: Assessment[], rows: Enrollment[], sample: boolean) {
    setOriginal(assessments);
    setBase(assessments);
    setEnrollments(rows);
    setLocked(new Set());
    setStep(0);
    setSelectedId(null);
    setIsSample(sample);
  }

  function moveByHand(date: string) {
    if (!selected) return;
    setBase(moveAssessment(plan.assessments, selected.id, date));
    setStep(0);
    setSelectedId(null);
  }

  function toggleLock(id: string) {
    const next = new Set(locked);
    if (!next.delete(id)) next.add(id);
    setLocked(next);
  }

  /** Stops the given assessments from moving before their original date, or lifts that rule. */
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

  return (
    <div className="page">
      <header className="bar">
        <span className="brand">NoClash</span>
        <span className="source">
          {isSample ? 'Showing an invented department' : `Showing your files, ${studentCount} students`}
        </span>
        {!isSample && (
          <button className="quiet" onClick={() => load(SAMPLE_ASSESSMENTS, SAMPLE_ENROLLMENTS, true)}>
            Show the sample
          </button>
        )}
        <button className="quiet" onClick={() => dialog.current?.showModal()}>
          Use your own schedule
        </button>
      </header>

      <main>
        <section className="summary">
          <h1 aria-live="polite">
            {now === 0
              ? `None of the ${studentCount} students have two assessments on one day.`
              : `${now} of ${studentCount} students have two assessments on one day.`}
          </h1>
          <p>
            {changes.length > 0 && `It was ${before.clashingStudents} before the changes below. `}
            {plan.score.overloadedStudents} students have a day that needs more than{' '}
            {settings.dailyCapacity} hours of study.
          </p>

          <fieldset className="steps">
            <legend>How many dates can you change?</legend>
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
                <span>{p.score.clashingStudents} clash</span>
              </button>
            ))}
          </fieldset>
          <label className="check">
            <input
              type="checkbox"
              checked={base.every((a) => a.earliest)}
              onChange={(e) => setNoEarlier(base.map((a) => a.id), e.target.checked)}
            />
            Only move assessments later, never earlier
          </label>
          {plans.length === 1 && (
            <p>No single move improves this schedule without giving some students more clashes.</p>
          )}
        </section>

        <div className="workspace">
          <Calendar
            assessments={plan.assessments}
            original={original}
            range={range}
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
                <h2>
                  {selected.course} {selected.title}
                </h2>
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
                  <p>Choose a number above to see the best dates to move, or select any assessment to move it yourself.</p>
                )}
                <ul className="changes">
                  {changes.map(({ was, now: moved }) => {
                    const others = sharedDay(was, original, profiles);
                    return (
                      <li key={was.id}>
                        <h3>
                          {was.course} {was.title}
                        </h3>
                        <p className="dates">
                          <s>{formatDate(was.date)}</s> <mark>{formatDate(moved.date)}</mark>
                        </p>
                        <p>
                          {others.length > 0
                            ? `${others[0].students} students also had ${others[0].name} that day.`
                            : 'Spreads study hours away from a crowded stretch.'}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                {(changes.length > 0 || locked.size > 0 || base.some((a) => a.earliest)) && (
                  <button className="quiet" onClick={reset}>
                    Reset the schedule
                  </button>
                )}
              </section>
            )}
          </aside>
        </div>
      </main>

      <ImportDialog
        ref={dialog}
        onLoad={(assessments, rows) => {
          load(assessments, rows, false);
          dialog.current?.close();
        }}
      />
    </div>
  );
}
