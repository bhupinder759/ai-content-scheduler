import { expect, test } from 'vitest';
import { api, BUSINESS, newAccount, newContent } from './helpers.js';

const asha = { name: 'Asha', email: 'Asha@Example.com', password: 'correct-horse', timezone: 'Asia/Kolkata' };

test('registers and logs in; the email is not case sensitive and the password never leaves the server', async () => {
  const res = await api.post('/auth/register').send(asha).expect(201);
  expect(res.body.user).toEqual({ id: expect.any(String), name: 'Asha', email: 'asha@example.com', timezone: 'Asia/Kolkata' });
  await api.post('/auth/login').send({ email: 'ASHA@example.com', password: 'correct-horse' }).expect(200);
});

test('an email can be registered once, even by simultaneous requests', async () => {
  const results = await Promise.all(Array.from({ length: 5 }, () => api.post('/auth/register').send(asha)));
  expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
});

test('a wrong password and an unknown email get the same answer', async () => {
  await api.post('/auth/register').send(asha);
  const wrong = await api.post('/auth/login').send({ email: asha.email, password: 'nope-nope' }).expect(401);
  const unknown = await api.post('/auth/login').send({ email: 'x@example.com', password: 'nope-nope' }).expect(401);
  expect(wrong.body).toEqual(unknown.body);
});

test('rejects weak input', async () => {
  await api.post('/auth/register').send({ ...asha, password: 'short' }).expect(400);
  await api.post('/auth/register').send({ ...asha, email: 'not-an-email' }).expect(400);
  await api.post('/auth/register').send({ ...asha, timezone: 'Mars/Base' }).expect(400);
});

test('a refresh token works once, and not after logout', async () => {
  const { refreshToken } = await newAccount();
  const next = await api.post('/auth/refresh').send({ refreshToken }).expect(200);
  await api.post('/auth/refresh').send({ refreshToken }).expect(401);
  await api.get('/me').set('authorization', `Bearer ${next.body.accessToken}`).expect(200);

  await api.post('/auth/logout').send({ refreshToken: next.body.refreshToken }).expect(204);
  await api.post('/auth/refresh').send({ refreshToken: next.body.refreshToken }).expect(401);
});

test('private routes need a valid token', async () => {
  for (const path of ['/me', '/business', '/content', '/posts', '/dashboard']) {
    await api.get(path).expect(401);
    await api.get(path).set('authorization', 'Bearer made.up.token').expect(401);
  }
});

test('saves the business profile and updates the user profile', async () => {
  const { auth } = await newAccount();
  expect((await api.get('/business').set(auth).expect(200)).body).toBeNull();
  await api.put('/business').set(auth).send(BUSINESS).expect(200);
  await api.put('/business').set(auth).send({ ...BUSINESS, location: 'Mumbai' }).expect(200);
  expect((await api.get('/business').set(auth)).body).toEqual({ ...BUSINESS, location: 'Mumbai' });

  const me = await api.patch('/me').set(auth).send({ name: 'Asha P', timezone: 'Europe/London' }).expect(200);
  expect(me.body).toMatchObject({ name: 'Asha P', timezone: 'Europe/London' });
});

test('one account cannot see or change the content of another', async () => {
  const owner = await newAccount();
  const other = await newAccount();
  const { id } = await newContent(owner.userId);
  await api.get(`/content/${id}`).set(other.auth).expect(404);
  await api.patch(`/content/${id}`).set(other.auth).send({ title: 'Mine now' }).expect(404);
  await api.delete(`/content/${id}`).set(other.auth).expect(404);
  expect((await api.get('/content').set(other.auth)).body.items).toEqual([]);
});
