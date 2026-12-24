import { config } from '../config.js';
import type { Content } from '../content/content.model.js';
import { callApi } from '../lib/retry.js';

const TIMEOUT_MS = 15_000;

/**
 * Sends one post to the publishing channel and returns the id the channel gave it.
 * The Idempotency-Key is the post's id. If the same post is ever sent twice (for example the server
 * stopped right after sending), the channel recognises the key and does not publish it again.
 */
export async function publish(postId: string, content: Content): Promise<string> {
  const response = await callApi(
    'The publishing channel',
    config.PUBLISH_WEBHOOK_URL,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'idempotency-key': postId,
        ...(config.PUBLISH_TOKEN && { authorization: `Bearer ${config.PUBLISH_TOKEN}` }),
      },
      body: JSON.stringify({
        title: content.title,
        description: content.description,
        callToAction: content.callToAction,
        hashtags: content.hashtags,
        imageUrl: content.imagePath && new URL(content.imagePath, config.PUBLIC_URL).href,
      }),
    },
    TIMEOUT_MS,
  );
  const body = (await response.json().catch(() => ({}))) as { id?: unknown };
  return String(body.id ?? postId);
}
