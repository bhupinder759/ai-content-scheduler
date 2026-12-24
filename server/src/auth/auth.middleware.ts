import type { Request, RequestHandler } from 'express';
import { unauthorized } from '../lib/errors.js';
import { verifyAccessToken } from './auth.service.js';

/** Every route behind this gets the user id from the token, never from the request body. */
export const requireAuth: RequestHandler = (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized('Please log in');
  res.locals.userId = verifyAccessToken(token);
  next();
};

export const userIdOf = (req: Request): string => req.res!.locals.userId as string;
