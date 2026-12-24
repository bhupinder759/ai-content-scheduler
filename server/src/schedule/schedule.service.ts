import { Types } from 'mongoose';
import { logActivity } from '../activity/activity.model.js';
import { UserModel } from '../auth/user.model.js';
import { requireContent } from '../content/content.service.js';
import { badRequest, conflict, isDuplicateKey, notFound } from '../lib/errors.js';
import { PostModel, type Post, type PostStatus } from './post.model.js';
import { occurrences, toMoment, type ScheduleRule } from './recurrence.js';

const DUPLICATE = 'This content is already scheduled for that time';

async function zoneOf(userId: string): Promise<string> {
  const user = await UserModel.findById(userId);
  if (!user) throw notFound('User not found');
  return user.timezone;
}

function requireFuture(date: Date): void {
  if (date <= new Date()) throw badRequest('Choose a date and time in the future');
}

export async function scheduleContent(
  userId: string,
  contentId: string,
  rule: ScheduleRule,
): Promise<{ created: number; alreadyScheduled: number }> {
  const content = await requireContent(userId, contentId);
  const times = occurrences(rule, await zoneOf(userId));
  requireFuture(times[0]!);

  // "Insert if missing", backed by the unique index on (contentId, runAt): tapping Schedule twice,
  // or two overlapping rules, can never create the same post twice.
  const seriesId = new Types.ObjectId();
  const result = await PostModel.bulkWrite(
    times.map((runAt) => ({
      updateOne: {
        filter: { contentId: content._id, runAt },
        update: { $setOnInsert: { userId: content.userId, seriesId, title: content.title, nextAttemptAt: runAt } },
        upsert: true,
      },
    })),
  );
  const created = result.upsertedCount;
  if (created === 0) throw conflict(DUPLICATE);
  await logActivity(userId, 'scheduled', content.title, created === 1 ? 'Scheduled' : `Scheduled ${created} posts`);
  return { created, alreadyScheduled: times.length - created };
}

/** Explains why a change matched nothing: wrong id, wrong status, or a worker is publishing it right now. */
async function explainNoMatch(userId: string, postId: string): Promise<Error> {
  const post = await PostModel.findOne({ _id: postId, userId });
  if (!post) return notFound('Scheduled post not found');
  if (post.lockedUntil > new Date()) return conflict('This post is being published right now');
  return conflict(`This post is already ${post.status}`);
}

/** Only posts that no worker is holding. Checking and changing happen in one database step. */
const changeable = (userId: string, postId: string, statuses: PostStatus[]) => ({
  _id: postId,
  userId,
  status: { $in: statuses },
  lockedUntil: { $lte: new Date() },
});

const readyToRun = (nextAttemptAt: Date) => ({ status: 'scheduled' as const, nextAttemptAt, attempts: 0, lastError: null });

export async function reschedulePost(userId: string, postId: string, date: string, time: string): Promise<Post> {
  const runAt = toMoment(date, time, await zoneOf(userId)).toJSDate();
  requireFuture(runAt);
  try {
    const post = await PostModel.findOneAndUpdate(
      changeable(userId, postId, ['scheduled', 'failed']),
      { runAt, ...readyToRun(runAt) },
      { returnDocument: 'after' },
    );
    if (!post) throw await explainNoMatch(userId, postId);
    await logActivity(userId, 'scheduled', post.title, 'Moved to a new time');
    return post;
  } catch (err) {
    if (isDuplicateKey(err)) throw conflict(DUPLICATE);
    throw err;
  }
}

/** Failed -> Scheduled. The worker picks it up on its next round. */
export async function retryPost(userId: string, postId: string): Promise<Post> {
  const post = await PostModel.findOneAndUpdate(changeable(userId, postId, ['failed']), readyToRun(new Date()), {
    returnDocument: 'after',
  });
  if (!post) throw await explainNoMatch(userId, postId);
  await logActivity(userId, 'scheduled', post.title, 'Retry requested');
  return post;
}

export async function cancelPost(userId: string, postId: string): Promise<void> {
  const post = await PostModel.findOneAndDelete(changeable(userId, postId, ['scheduled', 'failed']));
  if (!post) throw await explainNoMatch(userId, postId);
  await logActivity(userId, 'cancelled', post.title, 'Removed from the schedule');
}

/** Removes every post of a repeating schedule that has not been published yet. */
export async function cancelSeries(userId: string, seriesId: string): Promise<number> {
  const filter = { userId, seriesId, status: 'scheduled' as const, lockedUntil: { $lte: new Date() } };
  const first = await PostModel.findOne(filter);
  if (!first) throw notFound('Nothing left to cancel in this schedule');
  const { deletedCount } = await PostModel.deleteMany(filter);
  await logActivity(userId, 'cancelled', first.title, `Removed ${deletedCount} posts from the schedule`);
  return deletedCount;
}
