import { Router } from 'express';
import { z } from 'zod';
import { userIdOf } from '../auth/auth.middleware.js';
import { shortText } from '../lib/validation.js';
import { BusinessModel, type Business } from './business.model.js';

const businessBody = z.object({
  name: shortText,
  category: shortText,
  services: z.array(shortText).min(1).max(20),
  location: shortText,
  keywords: z.array(shortText).max(20),
});

const publicBusiness = ({ name, category, services, location, keywords }: Business) => ({
  name,
  category,
  services,
  location,
  keywords,
});

export const businessRouter = Router();

/** null until the user has filled in the business profile. */
businessRouter.get('/', async (req, res) => {
  const business = await BusinessModel.findOne({ userId: userIdOf(req) });
  res.json(business && publicBusiness(business));
});

businessRouter.put('/', async (req, res) => {
  const business = await BusinessModel.findOneAndUpdate({ userId: userIdOf(req) }, businessBody.parse(req.body), {
    upsert: true,
    returnDocument: 'after',
  });
  res.json(publicBusiness(business));
});
