import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { conflict, isDuplicateKey, unauthorized } from '../lib/errors.js';
import { SessionModel, UserModel, type User } from './user.model.js';

const ACCESS_TOKEN_MINUTES = 15;
const REFRESH_TOKEN_DAYS = 30;

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

async function issueTokens(userId: string): Promise<Tokens> {
  const refreshToken = randomBytes(32).toString('base64url');
  await SessionModel.create({
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
  });
  const accessToken = jwt.sign({}, config.JWT_SECRET, { subject: userId, expiresIn: `${ACCESS_TOKEN_MINUTES}m` });
  return { accessToken, refreshToken };
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
  timezone: string;
}): Promise<{ user: User; tokens: Tokens }> {
  const { password, ...profile } = input;
  try {
    const user = await UserModel.create({ ...profile, passwordHash: await bcrypt.hash(password, 12) });
    return { user, tokens: await issueTokens(user.id) };
  } catch (err) {
    if (isDuplicateKey(err)) throw conflict('This email is already registered');
    throw err;
  }
}

export async function login(email: string, password: string): Promise<{ user: User; tokens: Tokens }> {
  const user = await UserModel.findOne({ email }).select('+passwordHash');
  // One message for both cases, so nobody can find out which emails have an account.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw unauthorized('Wrong email or password');
  return { user, tokens: await issueTokens(user.id) };
}

/** Each refresh token works once: it is deleted in the same step that finds it, then replaced. */
export async function refresh(refreshToken: string): Promise<Tokens> {
  const session = await SessionModel.findOneAndDelete({ tokenHash: hashToken(refreshToken) });
  if (!session || session.expiresAt <= new Date()) throw unauthorized('Please log in again');
  return issueTokens(session.userId.toString());
}

export async function logout(refreshToken: string): Promise<void> {
  await SessionModel.deleteOne({ tokenHash: hashToken(refreshToken) });
}

/** Returns the user id inside a valid access token. */
export function verifyAccessToken(token: string): string {
  try {
    const { sub } = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof sub === 'string') return sub;
  } catch {
    // expired or changed token: same answer as below
  }
  throw unauthorized('Please log in again');
}
