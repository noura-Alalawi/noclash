import { useState, type FormEvent, type Ref } from 'react';
import { parseAssessments, parseEnrollments } from './core/csv';
import type { Assessment, Enrollment } from './core/model';

interface Props {
  ref: Ref<HTMLDialogElement>;
  onLoad: (assessments: Assessment[], enrollments: Enrollment[]) => void;
}

export function ImportDialog({ ref, onLoad }: Props) {
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const assessments = parseAssessments(await (data.get('assessments') as File).text());
      const enrollments = parseEnrollments(await (data.get('enrollments') as File).text());
      const taken = new Set(enrollments.map((e) => e.course));
      const unknown = [...new Set(assessments.map((a) => a.course))].filter((c) => !taken.has(c));
      if (unknown.length > 0) {
        throw new Error(`No students are enrolled in: ${unknown.join(', ')}. Check the names match in both files.`);
      }
      setError('');
      form.reset();
      onLoad(assessments, enrollments);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="import-title">
      <form onSubmit={submit}>
        <h2 id="import-title">Use your own schedule</h2>
        <p>Choose two CSV files. They are read in this browser and never uploaded.</p>

        <label>
          Assessments
          <input type="file" name="assessments" accept=".csv,text/csv" required />
        </label>
        <pre>{`course,title,date,study_hours,prep_days,meeting_days
Databases,Midterm,2027-02-23,10,5,Tue|Thu`}</pre>

        <label>
          Enrollments
          <input type="file" name="enrollments" accept=".csv,text/csv" required />
        </label>
        <pre>{`student_id,course
S1,Databases`}</pre>
        <p>Use made-up student numbers. Names are not needed.</p>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="submit">Load the schedule</button>
          <button type="button" className="quiet" onClick={(e) => e.currentTarget.closest('dialog')!.close()}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
