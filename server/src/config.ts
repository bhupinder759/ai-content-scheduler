import { z } from 'zod';

const seconds = z.coerce.number().positive();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  MONGO_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  /** Address the publishing channel uses to download images. */
  PUBLIC_URL: z.url().default('http://localhost:4000'),
  IMAGE_DIR: z.string().default('storage/images'),

  TEXT_PROVIDER: z.enum(['pollinations', 'openai', 'claude']).default('pollinations'),
  IMAGE_PROVIDER: z.enum(['pollinations', 'openai']).default('pollinations'),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_TEXT_MODEL: z.string().default('gpt-5.4-mini'),
  OPENAI_IMAGE_MODEL: z.string().default('gpt-image-1-mini'),
  ANTHROPIC_API_KEY: z.string().optional(),
  CLAUDE_MODEL: z.string().default('claude-opus-5-6'),

  RUN_WORKER: z.enum(['true', 'false']).default('true'),
  WORKER_POLL_SECONDS: seconds.default(5),
  PUBLISH_WEBHOOK_URL: z.url(),
  PUBLISH_TOKEN: z.string().optional(),
  PUBLISH_MAX_ATTEMPTS: z.coerce.number().int().positive().default(3),
  PUBLISH_RETRY_SECONDS: seconds.default(30),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const config = parsed.data;
