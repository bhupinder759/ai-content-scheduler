import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { notFound } from '../lib/errors.js';
import { shortText, timezone } from '../lib/validation.js';
import { requireAuth, userIdOf } from './auth.middleware.js';
import * as auth from './auth.service.js';
import { UserModel, type User } from './user.model.js';

const email = z.email().toLowerCase();
const registerBody = z.object({
  name: shortText,
  email,
  password: z.string().min(8, 'Use at least 8 characters').max(72), // bcrypt reads 72 bytes at most
  timezone: timezone.default('Asia/Kolkata'),
});
const loginBody = z.object({ email, password: z.string() });
const refreshBody = z.object({ refreshToken: z.string().min(1) });
const profileBody = z.object({ name: shortText, timezone }).partial();

const publicUser = (user: User) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  timezone: user.timezone,
});

/** Slows down password guessing. */
const loginLimit = rateLimit({
  windowMs: 60_000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 10,
  message: { error: 'Too many attempts. Wait a minute and try again.' },
});

export const authRouter = Router();

authRouter.post('/register', loginLimit, async (req, res) => {
  const { user, tokens } = await auth.register(registerBody.parse(req.body));
  res.status(201).json({ user: publicUser(user), ...tokens });
});

authRouter.post('/login', loginLimit, async (req, res) => {
  const body = loginBody.parse(req.body);
  const { user, tokens } = await auth.login(body.email, body.password);
  res.json({ user: publicUser(user), ...tokens });
});

authRouter.post('/refresh', async (req, res) => {
  res.json(await auth.refresh(refreshBody.parse(req.body).refreshToken));
});

authRouter.post('/logout', async (req, res) => {
  await auth.logout(refreshBody.parse(req.body).refreshToken);
  res.status(204).end();
});

export const profileRouter = Router();
profileRouter.use(requireAuth);

profileRouter.get('/', async (req, res) => {
  const user = await UserModel.findById(userIdOf(req));
  if (!user) throw notFound('User not found');
  res.json(publicUser(user));
});

profileRouter.patch('/', async (req, res) => {
  const user = await UserModel.findByIdAndUpdate(userIdOf(req), profileBody.parse(req.body), {
    returnDocument: 'after',
  });
  if (!user) throw notFound('User not found');
  res.json(publicUser(user));
});
