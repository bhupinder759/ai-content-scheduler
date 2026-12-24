import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { config } from '../config.js';
import { ApiError, callApi, withRetry } from '../lib/retry.js';
import { generatedText, SYSTEM_PROMPT, userPrompt, type GeneratedText, type TextRequest } from './prompts.js';

const TIMEOUT_MS = 45_000;

type TextProvider = (request: TextRequest) => Promise<GeneratedText>;

const JSON_EXAMPLE =
  '{"title": "...", "description": "...", "callToAction": "...", "hashtags": ["one", "two", "three"], "imagePrompt": "..."}';

/**
 * Free service, no key: one answer per 45 seconds (withRetry waits as long as it asks). It cannot
 * enforce a schema, so the answer is checked here and requested again when it is broken.
 */
const pollinations: TextProvider = (request) =>
  withRetry(async () => {
    const response = await callApi(
      'The text AI',
      'https://text.pollinations.ai/openai',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'openai',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: `${SYSTEM_PROMPT}\nAnswer with one JSON object only: ${JSON_EXAMPLE}` },
            { role: 'user', content: userPrompt(request) },
          ],
        }),
      },
      TIMEOUT_MS,
    );
    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return parseJsonAnswer(body.choices?.[0]?.message?.content ?? '');
  });

export function parseJsonAnswer(answer: string): GeneratedText {
  // Some models wrap the object in a code fence or add a sentence around it.
  const json = answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1);
  try {
    const post = JSON.parse(json) as Record<string, unknown>;
    // Small models sometimes send "bread fresh pune" instead of a list.
    if (typeof post.hashtags === 'string') post.hashtags = post.hashtags.split(/[\s,]+/);
    return generatedText.parse(post);
  } catch {
    throw new ApiError('The text AI returned an incomplete answer', true);
  }
}

/** Both SDKs below retry timeouts, 429 and 5xx themselves (maxRetries), and enforce the schema on the API side. */
const openai: TextProvider = async (request) => {
  const client = new OpenAI({ apiKey: config.OPENAI_API_KEY, timeout: TIMEOUT_MS, maxRetries: 2 });
  const response = await client.responses.parse({
    model: config.OPENAI_TEXT_MODEL,
    instructions: SYSTEM_PROMPT,
    input: userPrompt(request),
    text: { format: zodTextFormat(generatedText, 'social_post') },
  });
  if (!response.output_parsed) throw new ApiError('The text AI returned no post', false);
  return response.output_parsed;
};

const claude: TextProvider = async (request) => {
  const client = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY, timeout: TIMEOUT_MS, maxRetries: 2 });
  const response = await client.beta.messages.parse({
    model: config.CLAUDE_MODEL,
    max_tokens: 16_000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userPrompt(request) }],
    output_config: { effort: 'low', format: zodOutputFormat(generatedText) },
    // If a safety filter declines a harmless request, the API tries another Claude model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });
  if (response.stop_reason !== 'end_turn' || !response.parsed_output) {
    throw new ApiError('The text AI returned no post', false);
  }
  return response.parsed_output;
};

export const generateText: TextProvider = { pollinations, openai, claude }[config.TEXT_PROVIDER];
