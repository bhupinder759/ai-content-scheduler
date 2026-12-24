import { Router } from 'express';
import { Types } from 'mongoose';
import { userIdOf } from '../auth/auth.middleware.js';
import { countDrafts } from '../content/content.service.js';
import { PostModel, type PostStatus } from '../schedule/post.model.js';
import { publicPost } from '../schedule/posts.routes.js';
import { ActivityModel } from './activity.model.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', async (req, res) => {
  const userId = userIdOf(req);
  const [draft, groups, upcoming, activity] = await Promise.all([
    countDrafts(userId),
    PostModel.aggregate<{ _id: PostStatus; count: number }>([
      { $match: { userId: new Types.ObjectId(userId) } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    PostModel.find({ userId, status: 'scheduled' }).sort({ runAt: 1 }).limit(5),
    ActivityModel.find({ userId }).sort({ at: -1 }).limit(20),
  ]);
  const posts = Object.fromEntries(groups.map((group) => [group._id, group.count]));
  res.json({
    counts: { draft, scheduled: 0, published: 0, failed: 0, ...posts },
    upcoming: upcoming.map(publicPost),
    activity: activity.map(({ id, type, title, message, at }) => ({ id, type, title, message, at })),
  });
});
