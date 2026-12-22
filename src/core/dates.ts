// Dates are handled as whole UTC day numbers so time zones can never shift an exam by a day.
const MS_PER_DAY = 86_400_000;

export const toDay = (iso: string): number => Date.parse(`${iso}T00:00:00Z`) / MS_PER_DAY;

export const toIso = (day: number): string => new Date(day * MS_PER_DAY).toISOString().slice(0, 10);

export const weekday = (day: number): number => new Date(day * MS_PER_DAY).getUTCDay();

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = toDay(value);
  return Number.isFinite(day) && toIso(day) === value;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}
