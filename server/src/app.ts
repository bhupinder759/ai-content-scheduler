import { readFileSync } from 'node:fs';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';
import { dashboardRouter } from './activity/dashboard.routes.js';
import { requireAuth } from './auth/auth.middleware.js';
import { authRouter, profileRouter } from './auth/auth.routes.js';
import { businessRouter } from './business/business.routes.js';
import { config } from './config.js';
import { contentRouter } from './content/content.routes.js';
import { errorHandler, notFound } from './lib/errors.js';
import { postsRouter } from './schedule/posts.routes.js';

const openApi = parse(readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8')) as object;

export function createApp(): express.Express {
  const app = express();
  // Images are shown by the app and the publishing channel, which run on other addresses.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors()); // safe: login is a Bearer token, never a cookie
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApi));
  app.use('/images', express.static(config.IMAGE_DIR, { immutable: true, maxAge: '30d', index: false }));

  app.use('/auth', authRouter);
  app.use('/me', profileRouter);
  app.use('/business', requireAuth, businessRouter);
  app.use('/content', requireAuth, contentRouter);
  app.use('/posts', requireAuth, postsRouter);
  app.use('/dashboard', requireAuth, dashboardRouter);

  app.use(() => {
    throw notFound('Route not found');
  });
  app.use(errorHandler);
  return app;
}
