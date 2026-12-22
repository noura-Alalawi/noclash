import { expect, it } from 'vitest';
import { toCalendarFile } from './ics';

it('writes one all-day event per exam', () => {
  const file = toCalendarFile(
    [
      {
        id: 'Math, Discrete-Final',
        course: 'Math, Discrete',
        type: 'Final',
        date: '2027-05-31',
        studyHours: 14,
        prepDays: 4,
      },
    ],
    new Date('2027-01-05T10:20:30.123Z'),
  );
  const lines = file.split('\r\n');
  expect(lines).toContain('DTSTAMP:20270105T102030Z');
  expect(lines).toContain('DTSTART;VALUE=DATE:20270531');
  // The end date of an all-day event is the day after it.
  expect(lines).toContain('DTEND;VALUE=DATE:20270601');
  expect(lines).toContain('SUMMARY:Math\\, Discrete Final');
  expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
});
