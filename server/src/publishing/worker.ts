import { randomUUID } from 'node:crypto';
import { logActivity } from '../activity/activity.model.js';
import { config } from '../config.js';
import { ContentModel } from '../content/content.model.js';
import { ApiError, backoffMs } from '../lib/retry.js';
import { PostModel, type Post } from '../schedule/post.model.js';
import { publish } from './publisher.js';

const CONCURRENCY = 5;
/** Longer than one publish can take. If a worker dies, its post is free again after this time. */
const LOCK_MS = 60_000;

/**
 * Takes one due post. findOneAndUpdate finds and locks it in a single database step, so two
 * workers can never take the same post.
 */
async function claimDuePost(): Promise<Post | null> {
  const now = new Date();
  return PostModel.findOneAndUpdate(
    { status: 'scheduled', nextAttemptAt: { $lte: now }, lockedUntil: { $lte: now } },
    { $set: { lockedUntil: new Date(now.getTime() + LOCK_MS), lockId: randomUUID() }, $inc: { attempts: 1 } },
    { sort: { nextAttemptAt: 1 }, returnDocument: 'after' },
  );
}

/** Saves the result only if this worker still holds the lock. */
async function release(post: Post, changes: Partial<Post>): Promise<boolean> {
  const { matchedCount } = await PostModel.updateOne(
    { _id: post._id, lockId: post.lockId },
    { ...changes, lockId: null, lockedUntil: new Date(0) },
  );
  return matchedCount === 1;
}

async function processPost(post: Post): Promise<void> {
  try {
    // Only possible when earlier attempts died halfway, e.g. the server was killed while publishing.
    if (post.attempts > config.PUBLISH_MAX_ATTEMPTS) throw new ApiError('Publishing was interrupted too often', false);
    const content = await ContentModel.findById(post.contentId);
    if (!content) throw new ApiError('The content was deleted', false);
    const externalId = await publish(post.id, content);
    if (await release(post, { status: 'published', publishedAt: new Date(), externalId, lastError: null })) {
      await logActivity(post.userId, 'published', post.title, 'Published');
    }
  } catch (err) {
    if (!(err instanceof ApiError)) throw err; // our own bug or the database: the lock expires and it is tried again
    const canRetry = err.retryable && post.attempts < config.PUBLISH_MAX_ATTEMPTS;
    const waitMs = backoffMs(post.attempts, config.PUBLISH_RETRY_SECONDS * 1000);
    const saved = canRetry
      ? await release(post, { nextAttemptAt: new Date(Date.now() + waitMs), lastError: err.message })
      : await release(post, { status: 'failed', lastError: err.message });
    if (!saved) return;
    const message = canRetry
      ? `${err.message}. Attempt ${post.attempts} of ${config.PUBLISH_MAX_ATTEMPTS}, trying again soon`
      : err.message;
    await logActivity(post.userId, canRetry ? 'retrying' : 'failed', post.title, message);
  }
}

/** Publishes everything that is due, a few at a time. Returns how many posts were handled. */
export async function runDuePosts(): Promise<number> {
  let handled = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let post = await claimDuePost(); post; post = await claimDuePost()) {
        handled++;
        await processPost(post);
      }
    }),
  );
  return handled;
}

/** Checks for due posts every few seconds. The returned function stops it after the current round. */
export function startWorker(): () => Promise<void> {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let round = Promise.resolve();

  const tick = () => {
    round = runDuePosts()
      .then(() => undefined)
      .catch((err: unknown) => console.error('Worker round failed:', err))
      .finally(() => {
        if (!stopped) timer = setTimeout(tick, config.WORKER_POLL_SECONDS * 1000);
      });
  };
  tick();

  return async () => {
    stopped = true;
    clearTimeout(timer);
    await round;
  };
}
