import { closeDb, connectDb } from './db.js';
import { startWorker } from './publishing/worker.js';

// The worker on its own. Run as many of these as needed and set RUN_WORKER=false on the API servers.
await connectDb();
const stopWorker = startWorker();
console.log('Publishing worker started');

async function shutdown(): Promise<void> {
  await stopWorker();
  await closeDb();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
