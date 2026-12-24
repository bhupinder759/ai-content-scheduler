import { DateTime } from 'luxon';
import { z } from 'zod';
import { badRequest } from '../lib/errors.js';

export const MAX_POSTS = 60;

const start = {
  date: z.iso.date(), // "2026-12-26"
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM'),
};
const count = z.number().int().min(1).max(MAX_POSTS);

export const scheduleBody = z.discriminatedUnion('repeat', [
  z.object({ repeat: z.literal('once'), ...start }),
  z.object({ repeat: z.literal('daily'), ...start, count }),
  z.object({ repeat: z.literal('weekly'), ...start, count }),
  /** Chosen weekdays (1 = Monday ... 7 = Sunday), up to and including `until`. */
  z.object({
    repeat: z.literal('custom'),
    ...start,
    weekdays: z.array(z.number().int().min(1).max(7)).min(1),
    until: z.iso.date(),
  }),
]);
export type ScheduleRule = z.infer<typeof scheduleBody>;

/** The user's local date and time as an exact moment. */
export function toMoment(date: string, time: string, zone: string): DateTime {
  return DateTime.fromISO(`${date}T${time}`, { zone });
}

/**
 * Every time a rule publishes. Days are added in the user's time zone, so a 10:00 post stays at
 * 10:00 local time when the clocks change.
 */
export function occurrences(rule: ScheduleRule, zone: string): Date[] {
  const first = toMoment(rule.date, rule.time, zone);
  switch (rule.repeat) {
    case 'once':
      return [first.toJSDate()];
    case 'daily':
      return Array.from({ length: rule.count }, (_, i) => first.plus({ days: i }).toJSDate());
    case 'weekly':
      return Array.from({ length: rule.count }, (_, i) => first.plus({ weeks: i }).toJSDate());
    case 'custom': {
      const last = toMoment(rule.until, rule.time, zone);
      const dates: Date[] = [];
      for (let day = first; day <= last; day = day.plus({ days: 1 })) {
        if (rule.weekdays.includes(day.weekday)) dates.push(day.toJSDate());
        if (dates.length > MAX_POSTS) throw badRequest(`One schedule can create at most ${MAX_POSTS} posts`);
      }
      if (dates.length === 0) throw badRequest('None of the chosen days fall between the start and end date');
      return dates;
    }
  }
}
