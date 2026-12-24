import { afterEach, expect, test, vi } from 'vitest';
import { parseJsonAnswer } from '../src/ai/text.js';
import { ApiError, callApi, withRetry } from '../src/lib/retry.js';
import { occurrences } from '../src/schedule/recurrence.js';

const ZONE = 'Asia/Kolkata';
const iso = (dates: Date[]) => dates.map((date) => date.toISOString());

test('once, daily and weekly rules use the local time of the user', () => {
  const start = { date: '2026-12-30', time: '10:00' };
  expect(iso(occurrences({ repeat: 'once', ...start }, ZONE))).toEqual(['2026-12-30T04:30:00.000Z']);
  expect(iso(occurrences({ repeat: 'daily', ...start, count: 3 }, ZONE))).toEqual([
    '2026-12-30T04:30:00.000Z',
    '2026-12-31T04:30:00.000Z',
    '2027-01-01T04:30:00.000Z',
  ]);
  expect(iso(occurrences({ repeat: 'weekly', ...start, count: 2 }, ZONE))).toEqual([
    '2026-12-30T04:30:00.000Z',
    '2027-01-06T04:30:00.000Z',
  ]);
});

test('a custom rule picks weekdays up to and including the end date', () => {
  // 28 Dec 2026 is a Monday
  const rule = { repeat: 'custom' as const, date: '2026-12-28', time: '09:00', weekdays: [1, 5], until: '2027-01-04' };
  expect(iso(occurrences(rule, 'UTC')).map((date) => date.slice(0, 10))).toEqual(['2026-12-28', '2027-01-01', '2027-01-04']);
  expect(() => occurrences({ ...rule, weekdays: [7], until: '2026-12-30' }, 'UTC')).toThrow(/None of the chosen days/);
  expect(() => occurrences({ ...rule, weekdays: [1, 2, 3, 4, 5, 6, 7], until: '2030-01-01' }, 'UTC')).toThrow(/at most 60/);
});

test('10:00 stays 10:00 when the clocks change', () => {
  // Clocks go forward in London on 28 March 2027
  const dates = occurrences({ repeat: 'daily', date: '2027-03-27', time: '10:00', count: 2 }, 'Europe/London');
  expect(iso(dates)).toEqual(['2027-03-27T10:00:00.000Z', '2027-03-28T09:00:00.000Z']);
});

test('withRetry repeats temporary failures only', async () => {
  const flaky = vi.fn().mockRejectedValueOnce(new ApiError('busy', true)).mockResolvedValue('ok');
  await expect(withRetry(flaky, 3, 1)).resolves.toBe('ok');
  expect(flaky).toHaveBeenCalledTimes(2);

  const refused = vi.fn().mockRejectedValue(new ApiError('bad request', false));
  await expect(withRetry(refused, 3, 1)).rejects.toThrow('bad request');
  expect(refused).toHaveBeenCalledTimes(1);

  const down = vi.fn().mockRejectedValue(new ApiError('down', true));
  await expect(withRetry(down, 3, 1)).rejects.toThrow('down');
  expect(down).toHaveBeenCalledTimes(3);
});

afterEach(() => vi.unstubAllGlobals());

test.each([
  [429, true],
  [503, true],
  [400, false],
])('status %i is retryable: %s', async (status, retryable) => {
  vi.stubGlobal('fetch', async () => new Response('', { status }));
  await expect(callApi('The API', 'http://x', {}, 1000)).rejects.toMatchObject({ retryable });
});

test('waits as long as the API asks, and gives up when that is too long', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 402, headers: { 'retry-after': '20' } }));
  await expect(callApi('The API', 'http://x', {}, 1000)).rejects.toMatchObject({ retryable: true, retryAfterMs: 20_000 });

  const started = Date.now();
  const limited = vi.fn().mockRejectedValueOnce(new ApiError('limit', true, 150)).mockResolvedValue('ok');
  await expect(withRetry(limited, 3, 1)).resolves.toBe('ok');
  expect(Date.now() - started).toBeGreaterThanOrEqual(145);

  const farAway = vi.fn().mockRejectedValue(new ApiError('limit', true, 3_600_000));
  await expect(withRetry(farAway, 3, 1)).rejects.toThrow('limit');
  expect(farAway).toHaveBeenCalledTimes(1);
});

test('reads the JSON even inside a code fence, and refuses an incomplete answer', () => {
  const post = { title: 'T', description: 'D', callToAction: 'C', hashtags: ['a'], imagePrompt: 'I' };
  expect(parseJsonAnswer('```json\n' + JSON.stringify(post) + '\n```')).toEqual(post);
  expect(parseJsonAnswer(JSON.stringify({ ...post, hashtags: '#a, b c' })).hashtags).toEqual(['#a', 'b', 'c']);
  expect(() => parseJsonAnswer('{"title":"T"}')).toThrow(ApiError);
  expect(() => parseJsonAnswer('Sorry, I cannot')).toThrow(ApiError);
});
