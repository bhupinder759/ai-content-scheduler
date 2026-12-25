import Constants from 'expo-constants';
import { storage } from './storage';

const TOKENS_KEY = 'tokens';
const SERVER_KEY = 'server';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** In development the API runs on the same computer that serves the app. */
function defaultServer(): string {
  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return process.env.EXPO_PUBLIC_API_URL ?? `http://${devHost ?? 'localhost'}:4000`;
}

let server = defaultServer();
let tokens: Tokens | null = null;
let onSignedOut: () => void = () => {};

export const getServer = () => server;
export const imageUrl = (path: string) => server + path;

/** Loads what was saved on the phone. Returns true when a user is logged in. */
export async function restore(signedOut: () => void): Promise<boolean> {
  onSignedOut = signedOut;
  server = (await storage.get(SERVER_KEY)) ?? server;
  const saved = await storage.get(TOKENS_KEY);
  tokens = saved ? (JSON.parse(saved) as Tokens) : null;
  return tokens !== null;
}

export async function setServer(address: string): Promise<void> {
  server = address.trim().replace(/\/+$/, '');
  await storage.set(SERVER_KEY, server);
}

export async function setTokens(next: Tokens | null): Promise<void> {
  tokens = next;
  if (next) await storage.set(TOKENS_KEY, JSON.stringify(next));
  else await storage.remove(TOKENS_KEY);
}

export const getRefreshToken = () => tokens?.refreshToken;

// Loading and logging in are quick, so a silent server is noticed soon. Creating text or an image can take minutes.
const QUICK_TIMEOUT_MS = 10_000;
const SLOW_TIMEOUT_MS = 300_000;

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const isQuick = method === 'GET' || path.startsWith('/auth/');
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), isQuick ? QUICK_TIMEOUT_MS : SLOW_TIMEOUT_MS);
  try {
    return await fetch(server + path, {
      method,
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(tokens && { authorization: `Bearer ${tokens.accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeout.signal,
    });
  } catch {
    throw new ApiError(0, `Cannot reach the server at ${server}. Check your connection.`);
  } finally {
    clearTimeout(timer);
  }
}

let refreshing: Promise<boolean> | null = null;

/** Gets a new access token. Requests that fail together share one refresh, because each token works once. */
function refreshTokens(): Promise<boolean> {
  refreshing ??= (async () => {
    const response = await send('POST', '/auth/refresh', { refreshToken: tokens?.refreshToken });
    if (response.ok) await setTokens((await response.json()) as Tokens);
    return response.ok;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let response = await send(method, path, body);
  if (response.status === 401 && tokens) {
    if (await refreshTokens()) {
      response = await send(method, path, body);
    } else {
      await setTokens(null);
      onSignedOut();
    }
  }
  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!response.ok) throw new ApiError(response.status, data?.error ?? 'Something went wrong');
  return data as T;
}
