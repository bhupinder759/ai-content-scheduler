import { afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { channel } from './fake-channel.js';

// Each test process has its own database and its own fake publishing channel, so files run in parallel.
// The addresses must be in the environment before the app's config is loaded.
const server = process.env.TEST_MONGO_URL ?? 'mongodb://localhost:27018';
process.env.MONGO_URL = `${server}/content_scheduler_test_${process.env.VITEST_POOL_ID}`;
process.env.PUBLISH_WEBHOOK_URL = await channel.start();

const { closeDb, connectDb } = await import('../src/db.js');
await connectDb();

beforeEach(async () => {
  channel.reset();
  await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase(); // so the next run builds the indexes again
  await closeDb();
  channel.stop();
});
