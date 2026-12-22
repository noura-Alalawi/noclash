import { isIsoDate } from './dates';
import { EXAM_TYPES, type Enrollment, type Exam } from './model';

function splitLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      cells.push(cell.trim());
      cell = '';
    } else cell += char;
  }
  cells.push(cell.trim());
  return cells;
}

function readRows(text: string, required: string[], file: string) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const header = splitLine(lines[0]).map((h) => h.toLowerCase());
  const missing = required.filter((name) => !header.includes(name));
  if (missing.length) throw new Error(`${file} is missing these columns: ${missing.join(', ')}.`);

  const rows = lines.slice(1).flatMap((line, i) => {
    if (!line.trim()) return [];
    const cells = splitLine(line);
    const row = Object.fromEntries(header.map((name, c) => [name, cells[c] ?? '']));
    return [{ row, line: i + 2 }];
  });
  if (rows.length === 0) throw new Error(`${file} has a header but no rows.`);
  return rows;
}

export function parseExams(text: string): Exam[] {
  const columns = ['course', 'type', 'date', 'study_hours', 'prep_days'];
  return readRows(text, columns, 'The exams file').map(({ row, line }) => {
    const fail = (problem: string): never => {
      throw new Error(`Exams file, line ${line}: ${problem}`);
    };
    if (!row.course) fail('course is empty.');
    const type = EXAM_TYPES.find((name) => name.toLowerCase() === row.type.toLowerCase());
    if (!type) return fail(`"${row.type}" is not an exam type. Use Quiz, Midterm or Final.`);
    if (!isIsoDate(row.date)) fail(`"${row.date}" is not a date like 2027-02-14.`);
    const studyHours = Number(row.study_hours);
    if (!(studyHours > 0 && studyHours <= 200)) fail('study_hours must be between 1 and 200.');
    const prepDays = Number(row.prep_days);
    if (!(Number.isInteger(prepDays) && prepDays >= 1 && prepDays <= 60)) {
      fail('prep_days must be a whole number from 1 to 60.');
    }
    return {
      id: `a${line}`,
      course: row.course,
      type,
      date: row.date,
      studyHours,
      prepDays,
    };
  });
}

export function parseEnrollments(text: string): Enrollment[] {
  return readRows(text, ['student_id', 'course'], 'The enrollments file').map(({ row, line }) => {
    if (!row.student_id || !row.course) {
      throw new Error(`Enrollments file, line ${line}: student_id and course are both needed.`);
    }
    return { student: row.student_id, course: row.course };
  });
}
