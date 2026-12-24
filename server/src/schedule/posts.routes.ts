import { Router } from 'express';
import { z } from 'zod';
import { userIdOf } from '../auth/auth.middleware.js';
import { idParams } from '../lib/validation.js';
import { POST_STATUSES, PostModel, type Post } from './post.model.js';
import { scheduleBody } from './recurrence.js';
import * as service from './schedule.service.js';

const listQuery = z.object({ status: z.enum(POST_STATUSES).optional() });
const moveBody = scheduleBody.options[0].pick({ date: true, time: true });

export const publicPost = (post: Post) => ({
  id: post.id,
  contentId: post.contentId,
  seriesId: post.seriesId,
  title: post.title,
  status: post.status,
  runAt: post.runAt,
  attempts: post.attempts,
  nextAttemptAt: post.nextAttemptAt,
  publishedAt: post.publishedAt,
  lastError: post.lastError,
});

export const postsRouter = Router();

/** At most 200: waiting posts soonest first, everything else newest first. */
postsRouter.get('/', async (req, res) => {
  const { status } = listQuery.parse(req.query);
  const posts = await PostModel.find({ userId: userIdOf(req), ...(status && { status }) })
    .sort({ runAt: status === 'scheduled' ? 1 : -1 })
    .limit(200);
  res.json({ items: posts.map(publicPost) });
});

postsRouter.patch('/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const { date, time } = moveBody.parse(req.body);
  res.json(publicPost(await service.reschedulePost(userIdOf(req), id, date, time)));
});

postsRouter.post('/:id/retry', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(publicPost(await service.retryPost(userIdOf(req), id)));
});

postsRouter.delete('/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  await service.cancelPost(userIdOf(req), id);
  res.status(204).end();
});

postsRouter.delete('/series/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json({ removed: await service.cancelSeries(userIdOf(req), id) });
});
