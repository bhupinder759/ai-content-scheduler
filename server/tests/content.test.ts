import { beforeEach, expect, test, vi } from 'vitest';
import { ApiError } from '../src/lib/retry.js';
import { api, BUSINESS, newAccount } from './helpers.js';

const generateText = vi.hoisted(() => vi.fn());
const generateImage = vi.hoisted(() => vi.fn());
vi.mock('../src/ai/text.js', async (original) => ({ ...(await original<object>()), generateText }));
vi.mock('../src/ai/image.js', () => ({ generateImage }));

const input = { category: 'Educational', style: 'Friendly', topic: 'How to store bread' };
const answer = (title: string) => ({
  title,
  description: 'Keep it in a paper bag.',
  callToAction: 'Visit us today',
  hashtags: ['#fresh bread', 'Pune'],
  imagePrompt: 'A loaf on a wooden table.',
});

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  generateText.mockReset().mockResolvedValue(answer('Fresh for longer'));
  generateImage.mockReset().mockResolvedValue('/images/one.jpg');
});

async function accountWithBusiness() {
  const account = await newAccount();
  await api.put('/business').set(account.auth).send(BUSINESS).expect(200);
  return account;
}

test('the business profile is needed first', async () => {
  const { auth } = await newAccount();
  await api.post('/content/generate').set(auth).send(input).expect(400);
  expect(generateText).not.toHaveBeenCalled();
});

test('generates a draft from the business profile, category and style', async () => {
  const { auth } = await accountWithBusiness();
  const res = await api.post('/content/generate').set(auth).send(input).expect(201);
  expect(res.body).toMatchObject({ status: 'draft', title: 'Fresh for longer', hashtags: ['freshbread', 'Pune'], imagePath: null });
  expect(generateText).toHaveBeenCalledWith(expect.objectContaining({ ...input, business: expect.objectContaining(BUSINESS) }));
});

test('an image matches the text until the text changes', async () => {
  const { auth } = await accountWithBusiness();
  const { id } = (await api.post('/content/generate').set(auth).send(input)).body;

  const withImage = await api.post(`/content/${id}/image`).set(auth).send({}).expect(200);
  expect(withImage.body).toMatchObject({ imagePath: '/images/one.jpg', imageMatchesText: true });
  expect(generateImage).toHaveBeenCalledWith(expect.stringContaining('A loaf on a wooden table.'));

  const edited = await api.patch(`/content/${id}`).set(auth).send({ title: 'My title' }).expect(200);
  expect(edited.body).toMatchObject({ title: 'My title', imagePath: '/images/one.jpg', imageMatchesText: false });

  generateImage.mockResolvedValue('/images/two.jpg');
  const own = await api.post(`/content/${id}/image`).set(auth).send({ prompt: 'Sunrise over blue hills' }).expect(200);
  expect(own.body).toMatchObject({ imagePath: '/images/two.jpg', imagePrompt: 'Sunrise over blue hills', imageMatchesText: true });
});

test('regenerate asks for a different version and keeps the same content id', async () => {
  const { auth } = await accountWithBusiness();
  const { id } = (await api.post('/content/generate').set(auth).send(input)).body;
  generateText.mockResolvedValue(answer('A second idea'));
  const res = await api.post(`/content/${id}/regenerate`).set(auth).expect(200);
  expect(res.body).toMatchObject({ id, title: 'A second idea' });
  expect(generateText).toHaveBeenLastCalledWith(expect.objectContaining({ previousTitle: 'Fresh for longer' }));
});

test('when the AI is down the user gets a clear 502 and nothing is saved', async () => {
  const { auth } = await accountWithBusiness();
  generateText.mockRejectedValue(new ApiError('The text AI answered with status 503', true));
  const res = await api.post('/content/generate').set(auth).send(input).expect(502);
  expect(res.body.error).toMatch(/try again/i);
  expect((await api.get('/content').set(auth)).body.items).toEqual([]);
});

test('rejects unknown categories and styles', async () => {
  const { auth } = await accountWithBusiness();
  await api.post('/content/generate').set(auth).send({ ...input, category: 'Spam' }).expect(400);
  await api.post('/content/generate').set(auth).send({ ...input, topic: '' }).expect(400);
});
