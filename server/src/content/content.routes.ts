import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { CATEGORIES, STYLES } from '../ai/prompts.js';
import { userIdOf } from '../auth/auth.middleware.js';
import { idParams, shortText } from '../lib/validation.js';
import { scheduleBody } from '../schedule/recurrence.js';
import { scheduleContent } from '../schedule/schedule.service.js';
import { ContentModel, type Content } from './content.model.js';
import * as service from './content.service.js';

const generateBody = z.object({
  category: z.enum(CATEGORIES),
  style: z.enum(STYLES),
  topic: z.string().trim().min(3).max(300),
});
const editBody = z
  .object({
    title: shortText,
    description: z.string().trim().min(1).max(3000),
    callToAction: shortText,
    hashtags: z.array(z.string().trim().min(1).max(50)).max(10),
  })
  .partial();
const imageBody = z.object({ prompt: z.string().trim().min(3).max(1000).optional() });

/** AI calls cost money, so each user gets a limited number per minute. */
const aiLimit = rateLimit({
  windowMs: 60_000,
  limit: 15,
  keyGenerator: userIdOf,
  message: { error: 'Too many AI requests. Wait a minute and try again.' },
});

const publicContent = (content: Content, status: service.ContentStatus) => ({
  id: content.id,
  status,
  category: content.category,
  style: content.style,
  topic: content.topic,
  title: content.title,
  description: content.description,
  callToAction: content.callToAction,
  hashtags: content.hashtags,
  imagePrompt: content.imagePrompt,
  imagePath: content.imagePath,
  imageMatchesText: content.imageMatchesText,
  createdAt: content.createdAt,
});

async function withStatus(content: Content) {
  const statuses = await service.statusesOf([content]);
  return publicContent(content, statuses.get(content.id) ?? 'draft');
}

export const contentRouter = Router();

contentRouter.get('/options', (_req, res) => {
  res.json({ categories: CATEGORIES, styles: STYLES });
});

contentRouter.post('/generate', aiLimit, async (req, res) => {
  const content = await service.generateContent(userIdOf(req), generateBody.parse(req.body));
  res.status(201).json(publicContent(content, 'draft'));
});

/** The newest 100. */
contentRouter.get('/', async (req, res) => {
  const contents = await ContentModel.find({ userId: userIdOf(req) }).sort({ createdAt: -1 }).limit(100);
  const statuses = await service.statusesOf(contents);
  res.json({ items: contents.map((content) => publicContent(content, statuses.get(content.id) ?? 'draft')) });
});

contentRouter.get('/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(await withStatus(await service.requireContent(userIdOf(req), id)));
});

contentRouter.patch('/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(await withStatus(await service.editContent(userIdOf(req), id, editBody.parse(req.body))));
});

contentRouter.delete('/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  await service.deleteContent(userIdOf(req), id);
  res.status(204).end();
});

contentRouter.post('/:id/regenerate', aiLimit, async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(await withStatus(await service.regenerateContent(userIdOf(req), id)));
});

contentRouter.post('/:id/image', aiLimit, async (req, res) => {
  const { id } = idParams.parse(req.params);
  const { prompt } = imageBody.parse(req.body ?? {});
  res.json(await withStatus(await service.createImage(userIdOf(req), id, prompt)));
});

contentRouter.post('/:id/schedule', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.status(201).json(await scheduleContent(userIdOf(req), id, scheduleBody.parse(req.body)));
});
