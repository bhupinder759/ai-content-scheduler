import { expect, test } from 'vitest';
import { PostModel } from '../src/schedule/post.model.js';
import { api, inDays, newAccount, newContent } from './helpers.js';

async function setup() {
  const account = await newAccount();
  const content = await newContent(account.userId);
  const schedule = (body: object) => api.post(`/content/${content.id}/schedule`).set(account.auth).send(body);
  const posts = async () => (await api.get('/posts?status=scheduled').set(account.auth).expect(200)).body.items;
  return { ...account, content, schedule, posts };
}

test('scheduling moves the content from draft to scheduled', async () => {
  const { auth, content, schedule } = await setup();
  expect((await api.get(`/content/${content.id}`).set(auth)).body.status).toBe('draft');
  await schedule({ repeat: 'once', ...inDays(1) }).expect(201);
  expect((await api.get(`/content/${content.id}`).set(auth)).body.status).toBe('scheduled');
});

test('ten simultaneous taps on Schedule create one post', async () => {
  const { schedule, posts } = await setup();
  const results = await Promise.all(Array.from({ length: 10 }, () => schedule({ repeat: 'once', ...inDays(1) })));
  expect(results.filter((r) => r.status === 201)).toHaveLength(1);
  expect(results.filter((r) => r.status === 409)).toHaveLength(9);
  expect(await posts()).toHaveLength(1);
});

test('an overlapping rule adds only the missing times', async () => {
  const { schedule, posts } = await setup();
  await schedule({ repeat: 'once', ...inDays(2) }).expect(201);
  const res = await schedule({ repeat: 'daily', ...inDays(1), count: 3 }).expect(201);
  expect(res.body).toEqual({ created: 2, alreadyScheduled: 1 });
  expect(await posts()).toHaveLength(3);
});

test('rejects the past and invalid rules', async () => {
  const { schedule, posts } = await setup();
  await schedule({ repeat: 'once', ...inDays(-1) }).expect(400);
  await schedule({ repeat: 'daily', ...inDays(1), count: 500 }).expect(400);
  await schedule({ repeat: 'once', date: '2027-02-30', time: '10:00' }).expect(400);
  await schedule({ repeat: 'hourly', ...inDays(1) }).expect(400);
  expect(await posts()).toEqual([]);
});

test('a post can be moved, but not onto a time that is taken', async () => {
  const { auth, schedule, posts } = await setup();
  await schedule({ repeat: 'daily', ...inDays(1), count: 2 }).expect(201);
  const [first] = await posts();
  await api.patch(`/posts/${first.id}`).set(auth).send(inDays(2)).expect(409);
  await api.patch(`/posts/${first.id}`).set(auth).send(inDays(-1)).expect(400);
  const moved = await api.patch(`/posts/${first.id}`).set(auth).send(inDays(5, '18:30')).expect(200);
  expect(moved.body.runAt).toBe(moved.body.nextAttemptAt);
  expect((await posts())[1].id).toBe(first.id);
});

test('deletes one post or the rest of a series', async () => {
  const { auth, content, schedule, posts } = await setup();
  await schedule({ repeat: 'daily', ...inDays(1), count: 4 }).expect(201);
  const [first] = await posts();
  await api.delete(`/posts/${first.id}`).set(auth).expect(204);
  expect((await api.delete(`/posts/series/${first.seriesId}`).set(auth).expect(200)).body).toEqual({ removed: 3 });
  expect((await api.get(`/content/${content.id}`).set(auth)).body.status).toBe('draft');
});

test('a published post cannot be moved, deleted or retried', async () => {
  const { auth, schedule, posts } = await setup();
  await schedule({ repeat: 'once', ...inDays(1) });
  const [post] = await posts();
  await PostModel.updateOne({ _id: post.id }, { status: 'published' });
  await api.patch(`/posts/${post.id}`).set(auth).send(inDays(3)).expect(409);
  await api.delete(`/posts/${post.id}`).set(auth).expect(409);
  await api.post(`/posts/${post.id}/retry`).set(auth).expect(409);
});

test("another user's posts are out of reach", async () => {
  const { schedule, posts } = await setup();
  await schedule({ repeat: 'once', ...inDays(1) });
  const [post] = await posts();
  const other = await newAccount();
  await api.patch(`/posts/${post.id}`).set(other.auth).send(inDays(3)).expect(404);
  await api.delete(`/posts/${post.id}`).set(other.auth).expect(404);
  await api.delete(`/posts/series/${post.seriesId}`).set(other.auth).expect(404);
  expect((await api.get('/posts').set(other.auth)).body.items).toEqual([]);
});
