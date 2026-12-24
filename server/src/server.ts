import { createApp } from './app.js';
import { config } from './config.js';
import { closeDb, connectDb } from './db.js';
import { startWorker } from './publishing/worker.js';

const app = createApp();
await connectDb();
const server = app.listen(config.PORT, (err) => {
  if (err) throw err;
  console.log(`API on http://localhost:${config.PORT}, docs on http://localhost:${config.PORT}/docs`);
});
const stopWorker = config.RUN_WORKER === 'true' ? startWorker() : undefined;

function shutdown(): void {
  server.close(async () => {
    await stopWorker?.();
    await closeDb();
  });
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
