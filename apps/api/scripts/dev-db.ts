// Local development MongoDB (downloads a mongod binary on first run). Not for production.
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Outside the project folder: cloud-sync tools can corrupt live database files.
const dbPath = process.env.DEV_DB_PATH ?? join(process.env.LOCALAPPDATA ?? join(homedir(), '.local', 'share'), 'gymhage', 'mongo');
mkdirSync(dbPath, { recursive: true });

const port = Number(process.env.DEV_DB_PORT ?? 27017);
const server = await MongoMemoryServer.create({ instance: { port, dbPath, storageEngine: 'wiredTiger' } });
console.log(`MongoDB ready at ${server.getUri()} (data: ${dbPath})`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await server.stop({ doCleanup: false });
    process.exit(0);
  });
}
setInterval(() => {}, 1 << 30);
