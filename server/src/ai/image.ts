import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import OpenAI from 'openai';
import { config } from '../config.js';
import { ApiError, callApi, withRetry } from '../lib/retry.js';

const TIMEOUT_MS = 90_000;
const SIZE = 1024;

type ImageProvider = (prompt: string) => Promise<Buffer>;

const pollinations: ImageProvider = (prompt) =>
  withRetry(async () => {
    const url = new URL(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}`);
    // A random seed, so "Regenerate" gives a new picture for the same prompt.
    url.search = new URLSearchParams({
      width: String(SIZE),
      height: String(SIZE),
      seed: String(Math.floor(Math.random() * 1_000_000)),
    }).toString();
    const response = await callApi('The image AI', url.href, {}, TIMEOUT_MS);
    return Buffer.from(await response.arrayBuffer());
  });

const openai: ImageProvider = async (prompt) => {
  const client = new OpenAI({ apiKey: config.OPENAI_API_KEY, timeout: TIMEOUT_MS, maxRetries: 2 });
  const result = await client.images.generate({
    model: config.OPENAI_IMAGE_MODEL,
    prompt,
    size: `${SIZE}x${SIZE}`,
    output_format: 'jpeg',
  });
  return Buffer.from(result.data?.[0]?.b64_json ?? '', 'base64');
};

const generate = { pollinations, openai }[config.IMAGE_PROVIDER];

const isJpeg = (file: Buffer) => file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));

/** Creates the picture, saves it and returns its path on this server, e.g. "/images/<id>.jpg". */
export async function generateImage(prompt: string): Promise<string> {
  const file = await generate(prompt);
  if (!isJpeg(file)) throw new ApiError('The image AI did not return a picture', false);
  const name = `${randomUUID()}.jpg`;
  await mkdir(config.IMAGE_DIR, { recursive: true });
  await writeFile(path.join(config.IMAGE_DIR, name), file);
  return `/images/${name}`;
}
