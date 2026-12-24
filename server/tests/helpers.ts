import { DateTime } from 'luxon';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { ContentModel, type Content } from '../src/content/content.model.js';

export const api = request(createApp());
export const ZONE = 'Asia/Kolkata';

export interface Account {
  userId: string;
  auth: { authorization: string };
  refreshToken: string;
}

let counter = 0;

export async function newAccount(): Promise<Account> {
  const res = await api
    .post('/auth/register')
    .send({ name: 'Asha', email: `user${++counter}@example.com`, password: 'correct-horse', timezone: ZONE })
    .expect(201);
  return {
    userId: res.body.user.id,
    auth: { authorization: `Bearer ${res.body.accessToken}` },
    refreshToken: res.body.refreshToken,
  };
}

export const BUSINESS = {
  name: 'Sunrise Bakery',
  category: 'Bakery',
  services: ['Bread', 'Cakes'],
  location: 'Pune',
  keywords: ['fresh'],
};

/** A saved draft, without calling the AI. */
export const newContent = (userId: string, title = 'Weekly tips'): Promise<Content> =>
  ContentModel.create({
    userId,
    title,
    category: 'Tips',
    style: 'Friendly',
    topic: 'Storing bread',
    description: 'Keep bread in a paper bag.',
    callToAction: 'Visit us today',
    hashtags: ['bread'],
    imagePrompt: 'A loaf of bread on a table.',
  });

/** The local date and time a number of days from now, as the app sends it. */
export function inDays(days: number, time = '10:00'): { date: string; time: string } {
  return { date: DateTime.now().setZone(ZONE).plus({ days }).toISODate()!, time };
}
