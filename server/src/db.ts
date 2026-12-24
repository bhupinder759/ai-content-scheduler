import mongoose from 'mongoose';
import { config } from './config.js';

/** Connects and builds the indexes. The unique indexes must exist before the first request. */
export async function connectDb(): Promise<void> {
  await mongoose.connect(config.MONGO_URL);
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export const closeDb = () => mongoose.disconnect();
