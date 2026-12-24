import { setTimeout as sleep } from 'node:timers/promises';

/** A failed call to an outside API. `retryable` says whether trying again can help. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    /** How long the API asked us to wait (its Retry-After header). */
    readonly retryAfterMs = 0,
  ) {
    super(message);
  }
}

/** Exponential backoff: base, base x2, base x4... plus up to 20% so many retries do not land together. */
export const backoffMs = (attempt: number, baseMs: number) => baseMs * 2 ** (attempt - 1) * (1 + Math.random() * 0.2);

/** Nobody wants to look at a spinner for longer than this. */
const MAX_WAIT_MS = 60_000;

export async function withRetry<T>(work: () => Promise<T>, attempts = 5, baseMs = 1000): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work();
    } catch (err) {
      if (attempt >= attempts || !(err instanceof ApiError) || !err.retryable) throw err;
      if (err.retryAfterMs > MAX_WAIT_MS) throw err;
      await sleep(Math.max(backoffMs(attempt, baseMs), err.retryAfterMs));
    }
  }
}

/**
 * fetch() with a timeout. Worth a retry: timeouts, network errors, 408, 429, 5xx and any answer that
 * says when to come back. Other 4xx answers will not change, so they are not repeated.
 */
export async function callApi(name: string, url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError';
    throw new ApiError(timedOut ? `${name} did not answer in time` : `${name} could not be reached`, true);
  }
  if (!response.ok) {
    await response.body?.cancel();
    const retryAfterMs = (Number(response.headers.get('retry-after')) || 0) * 1000;
    const { status } = response;
    const retryable = status === 408 || status === 429 || status >= 500 || retryAfterMs > 0;
    throw new ApiError(`${name} answered with status ${status}`, retryable, retryAfterMs);
  }
  return response;
}
