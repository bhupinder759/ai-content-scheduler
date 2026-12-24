import { Types } from 'mongoose';
import { expect, test } from 'vitest';
import { runDuePosts } from '../src/publishing/worker.js';
import { PostModel, type Post } from '../src/schedule/post.model.js';
import { channel } from './fake-channel.js';
import { api, newAccount, newContent } from './helpers.js';

const MINUTE = 60_000;

/** Posts whose time has just come, one minute apart. */
async function duePosts(count: number) {
  const account = await newAccount();
  const content = await newContent(account.userId);
  const posts = await PostModel.create(
    Array.from({ length: count }, (_, i) => {
      const runAt = new Date(Date.now() - (i + 1) * MINUTE);
      return { userId: account.userId, contentId: content._id, seriesId: new Types.ObjectId(), title: content.title, runAt, nextAttemptAt: runAt };
    }),
  );
  return { ...account, content, posts, post: posts[0]! };
}

const reload = async (post: Post) => (await PostModel.findById(post._id))!;
/** Pretends the waiting time before the next attempt has passed. */
const skipWait = (post: Post) => PostModel.updateOne({ _id: post._id }, { nextAttemptAt: new Date(0) });

test('publishes due posts and leaves later ones alone', async () => {
  const { auth, posts } = await duePosts(2);
  const later = new Date(Date.now() + 60 * MINUTE);
  await PostModel.updateOne({ _id: posts[1]!._id }, { runAt: later, nextAttemptAt: later });

  expect(await runDuePosts()).toBe(1);
  expect(await reload(posts[0]!)).toMatchObject({ status: 'published', externalId: 'ext_1', attempts: 1 });
  expect(await reload(posts[1]!)).toMatchObject({ status: 'scheduled', attempts: 0 });

  const { counts, activity } = (await api.get('/dashboard').set(auth).expect(200)).body;
  expect(counts).toEqual({ draft: 0, scheduled: 1, published: 1, failed: 0 });
  expect(activity[0]).toMatchObject({ type: 'published', title: 'Weekly tips' });
});

test('four workers at the same time publish 20 posts exactly once each', async () => {
  const { posts } = await duePosts(20);
  await Promise.all([runDuePosts(), runDuePosts(), runDuePosts(), runDuePosts()]);
  expect(channel.received).toHaveLength(20);
  expect(new Set(channel.received.map((r) => r.key))).toEqual(new Set(posts.map((post) => post.id)));
  expect(await PostModel.countDocuments({ status: 'published' })).toBe(20);
});

test('an API error is retried with growing waits, then the post fails; Retry publishes it', async () => {
  const { auth, post } = await duePosts(1);
  channel.status = 503;

  await runDuePosts();
  const first = await reload(post);
  expect(first).toMatchObject({ status: 'scheduled', attempts: 1, lastError: expect.stringContaining('503') });
  expect(first.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 25_000);
  expect(await runDuePosts()).toBe(0); // not before the wait is over

  await skipWait(post);
  await runDuePosts();
  expect((await reload(post)).nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 55_000);

  await skipWait(post);
  await runDuePosts();
  expect(await reload(post)).toMatchObject({ status: 'failed', attempts: 3 });
  expect(await runDuePosts()).toBe(0); // failed posts wait for the user

  channel.status = 201;
  await api.post(`/posts/${post.id}/retry`).set(auth).expect(200);
  await runDuePosts();
  expect(await reload(post)).toMatchObject({ status: 'published', lastError: null });
  expect(new Set(channel.received.map((r) => r.key))).toEqual(new Set([post.id])); // same key every time
});

test('a request the channel refuses fails at once', async () => {
  const { post } = await duePosts(1);
  channel.status = 400;
  await runDuePosts();
  expect(await reload(post)).toMatchObject({ status: 'failed', attempts: 1 });
});

test('a post held by a worker cannot be taken, moved or deleted; it is free again when the lock runs out', async () => {
  const { auth, post } = await duePosts(1);
  await PostModel.updateOne({ _id: post._id }, { lockId: 'dead-worker', lockedUntil: new Date(Date.now() + MINUTE), attempts: 1 });
  expect(await runDuePosts()).toBe(0);
  const res = await api.delete(`/posts/${post.id}`).set(auth).expect(409);
  expect(res.body.error).toMatch(/being published/);

  await PostModel.updateOne({ _id: post._id }, { lockedUntil: new Date(Date.now() - 1) });
  expect(await runDuePosts()).toBe(1);
  expect(await reload(post)).toMatchObject({ status: 'published', attempts: 2 });
});

test('a post that keeps dying halfway is failed instead of tried forever', async () => {
  const { post } = await duePosts(1);
  await PostModel.updateOne({ _id: post._id }, { attempts: 3 });
  await runDuePosts();
  expect(await reload(post)).toMatchObject({ status: 'failed' });
  expect(channel.received).toHaveLength(0);
});

test('sends the latest text, and deleting the content removes its waiting posts', async () => {
  const { auth, content, posts } = await duePosts(1);
  await api.patch(`/content/${content.id}`).set(auth).send({ title: 'Better title' }).expect(200);
  await runDuePosts();
  expect(channel.received[0]!.body.title).toBe('Better title');

  const later = new Date(Date.now() + 60 * MINUTE);
  await PostModel.create({ userId: posts[0]!.userId, contentId: content._id, seriesId: new Types.ObjectId(), title: 'x', runAt: later, nextAttemptAt: later });
  await api.delete(`/content/${content.id}`).set(auth).expect(204);
  const left = (await api.get('/posts').set(auth)).body.items;
  expect(left).toEqual([expect.objectContaining({ status: 'published', title: 'Better title' })]);
});
