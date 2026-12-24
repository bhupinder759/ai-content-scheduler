import type { NextFunction, Request, Response } from 'express';
import { mongo } from 'mongoose';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (message: string) => new HttpError(400, message);
export const unauthorized = (message: string) => new HttpError(401, message);
export const notFound = (message: string) => new HttpError(404, message);
export const conflict = (message: string) => new HttpError(409, message);
export const badGateway = (message: string) => new HttpError(502, message);

/** True when a unique index refused the write. */
export const isDuplicateKey = (err: unknown) => err instanceof mongo.MongoServerError && err.code === 11000;

/** Errors thrown by express.json() (bad JSON, body too large) carry their own 4xx status. */
function clientErrorStatus(err: unknown): number | undefined {
  if (err instanceof Error && 'status' in err && typeof err.status === 'number') {
    return err.status >= 400 && err.status < 500 ? err.status : undefined;
  }
  return undefined;
}

export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
    const first = details[0];
    res.status(400).json({ error: first ? `${first.field || 'body'}: ${first.message}` : 'Invalid input', details });
    return;
  }
  const status = err instanceof HttpError ? err.status : clientErrorStatus(err);
  if (status !== undefined) {
    res.status(status).json({ error: (err as Error).message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
}
