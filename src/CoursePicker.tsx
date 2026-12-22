import { useState } from 'react';

/** A short list is quicker to scan than to search. */
const SEARCH_ABOVE = 12;

interface Props {
  all: string[];
  chosen: string[];
  onChange: (courses: string[]) => void;
  onDone: () => void;
  /** Fills in sample courses. Only offered with the sample schedule. */
  onExample?: () => void;
}

export function CoursePicker({ all, chosen, onChange, onDone, onExample }: Props) {
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const shown = all.filter((course) => chosen.includes(course) || course.toLowerCase().includes(term));

  const toggle = (course: string) =>
    onChange(chosen.includes(course) ? chosen.filter((c) => c !== course) : [...chosen, course]);

  return (
    <form
      className="course-picker"
      onSubmit={(e) => {
        e.preventDefault();
        if (chosen.length > 0) onDone();
      }}
    >
      {all.length > SEARCH_ABOVE && (
        <label className="field">
          Find a course
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      )}
      <fieldset className="chips">
        <legend>Select all your courses</legend>
        {shown.map((course) => (
          <label key={course}>
            <input type="checkbox" checked={chosen.includes(course)} onChange={() => toggle(course)} />
            {course}
          </label>
        ))}
      </fieldset>
      {term && !all.some((c) => c.toLowerCase().includes(term)) && (
        <p>No course matches “{search.trim()}”.</p>
      )}
      <div className="actions">
        <button type="submit" disabled={chosen.length === 0}>
          Show my exams
        </button>
        {onExample && chosen.length === 0 && (
          <button type="button" className="quiet" onClick={onExample}>
            Try an example
          </button>
        )}
      </div>
    </form>
  );
}
