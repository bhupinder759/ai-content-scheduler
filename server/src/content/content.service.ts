import { generateImage } from '../ai/image.js';
import type { CATEGORIES, STYLES, TextRequest } from '../ai/prompts.js';
import { generateText } from '../ai/text.js';
import { logActivity } from '../activity/activity.model.js';
import { BusinessModel } from '../business/business.model.js';
import { badGateway, badRequest, notFound } from '../lib/errors.js';
import { PostModel, type PostStatus } from '../schedule/post.model.js';
import { ContentModel, type Content } from './content.model.js';

export interface GenerateInput {
  category: (typeof CATEGORIES)[number];
  style: (typeof STYLES)[number];
  topic: string;
}
export type ContentStatus = 'draft' | PostStatus;

/** Finds content only if it belongs to this user, so one account can never reach another's data. */
export async function requireContent(userId: string, contentId: string): Promise<Content> {
  const content = await ContentModel.findOne({ _id: contentId, userId });
  if (!content) throw notFound('Content not found');
  return content;
}

/** AI errors reach the app as a 502 with a message the user can act on. Details go to the server log. */
async function callAi<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    console.error('AI request failed:', err);
    throw badGateway('The AI service is not answering right now. Please try again in a minute.');
  }
}

async function writeText(userId: string, input: GenerateInput, previousTitle?: string) {
  const business = await BusinessModel.findOne({ userId }).lean();
  if (!business) throw badRequest('Fill in your business profile first');
  const request: TextRequest = { ...input, business, previousTitle };
  const text = await callAi(() => generateText(request));
  return { ...text, hashtags: text.hashtags.map((tag) => tag.replace(/[#\s]/g, '')).filter(Boolean).slice(0, 5) };
}

export async function generateContent(userId: string, input: GenerateInput): Promise<Content> {
  const text = await writeText(userId, input);
  const content = await ContentModel.create({ userId, ...input, ...text });
  await logActivity(userId, 'created', content.title, 'Draft written by AI');
  return content;
}

/** Saves new text and keeps the title of waiting posts in step with it. */
async function saveText(content: Content, changes: Partial<Content>, message: string): Promise<Content> {
  content.set({ ...changes, imageMatchesText: false });
  await content.save();
  await PostModel.updateMany({ contentId: content._id, status: { $ne: 'published' } }, { title: content.title });
  await logActivity(content.userId, 'edited', content.title, message);
  return content;
}

export async function regenerateContent(userId: string, contentId: string): Promise<Content> {
  const content = await requireContent(userId, contentId);
  const { category, style, topic } = content;
  return saveText(content, await writeText(userId, { category, style, topic }, content.title), 'New version written by AI');
}

export async function editContent(
  userId: string,
  contentId: string,
  changes: { title?: string | undefined; description?: string | undefined; callToAction?: string | undefined; hashtags?: string[] | undefined },
): Promise<Content> {
  return saveText(await requireContent(userId, contentId), changes, 'Text edited');
}

export async function createImage(userId: string, contentId: string, prompt?: string): Promise<Content> {
  const content = await requireContent(userId, contentId);
  const imagePrompt = prompt ?? content.imagePrompt;
  const imagePath = await callAi(() => generateImage(`${imagePrompt} No text and no logos in the picture.`));
  content.set({ imagePrompt, imagePath, imageMatchesText: true });
  await content.save();
  await logActivity(userId, 'image', content.title, 'Image created by AI');
  return content;
}

/** Published posts stay in the history; posts that are still waiting are removed with the content. */
export async function deleteContent(userId: string, contentId: string): Promise<void> {
  const content = await requireContent(userId, contentId);
  await PostModel.deleteMany({ contentId, status: { $ne: 'published' } });
  await content.deleteOne();
  await logActivity(userId, 'cancelled', content.title, 'Content deleted');
}

/** No posts: draft. Something waiting: scheduled. Otherwise the result of the newest post. */
export async function statusesOf(contents: Content[]): Promise<Map<string, ContentStatus>> {
  const posts = await PostModel.find({ contentId: { $in: contents.map((c) => c._id) } })
    .select('contentId status')
    .sort({ runAt: 1 })
    .lean();
  const statuses = new Map<string, ContentStatus>();
  for (const post of posts) {
    const id = post.contentId.toString();
    if (statuses.get(id) !== 'scheduled') statuses.set(id, post.status);
  }
  return statuses;
}

export const countDrafts = async (userId: string): Promise<number> =>
  ContentModel.countDocuments({ userId, _id: { $nin: await PostModel.distinct('contentId', { userId }) } });
