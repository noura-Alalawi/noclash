import { useState, type FormEvent, type Ref } from 'react';
import { parseExams, parseEnrollments } from './core/csv';
import type { Exam, Enrollment } from './core/model';

interface Props {
  ref: Ref<HTMLDialogElement>;
  onLoad: (exams: Exam[], enrollments: Enrollment[]) => void;
}

export function ImportDialog({ ref, onLoad }: Props) {
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const exams = parseExams(await (data.get('exams') as File).text());
      const enrollments = parseEnrollments(await (data.get('enrollments') as File).text());
      const taken = new Set(enrollments.map((e) => e.course));
      const unknown = [...new Set(exams.map((a) => a.course))].filter((c) => !taken.has(c));
      if (unknown.length > 0) {
        throw new Error(
          `No students are enrolled in: ${unknown.join(', ')}. Check the names match in both files.`,
        );
      }
      setError('');
      form.reset();
      onLoad(exams, enrollments);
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
          Exams
          <input type="file" name="exams" accept=".csv,text/csv" required />
        </label>
        <pre>{`course,type,date,study_hours,prep_days
Databases,Final,2027-05-26,12,4`}</pre>

        <label>
          Enrollments
          <input type="file" name="enrollments" accept=".csv,text/csv" required />
        </label>
        <pre>{`student_id,course
S1,Databases`}</pre>
        <p>The exam type is Quiz, Midterm or Final.</p>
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
