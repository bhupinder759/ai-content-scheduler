/** All times are shown in the time zone of the user's profile, the same one schedules are entered in. */
export const formatDateTime = (iso: string, timeZone?: string) =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

const pad = (value: number) => String(value).padStart(2, '0');
export const toDateText = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const toTimeText = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** The date and time a clock in this time zone shows, for example ["2026-12-26", "10:00"]. */
export function wallClock(at: Date, timeZone?: string): [date: string, time: string] {
  const text = at.toLocaleString('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'short' }); // "2026-12-26 10:00"
  return [text.slice(0, 10), text.slice(11, 16)];
}

/** "bread, cakes ,, " -> ["bread", "cakes"] */
export const toList = (text: string) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
