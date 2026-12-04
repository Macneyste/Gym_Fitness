import { MongoStore } from 'connect-mongo';
import mongoose from 'mongoose';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { devMailer, unconfiguredMailer } from './lib/mail.ts';
import { seedContent } from './seed/run.ts';

const config = loadConfig();

// The dev database may still be starting when all processes launch together.
for (let attempt = 1; ; attempt++) {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    break;
  } catch (e) {
    if (config.production || attempt >= 60) throw e;
    console.log('Waiting for MongoDB...');
    await new Promise((r) => setTimeout(r, 2000));
  }
}
await mongoose.syncIndexes();
if (!config.production) await seedContent();

const store = MongoStore.create({ client: mongoose.connection.getClient() as never, collectionName: 'sessions', ttl: 14 * 86_400 });
const server = createApp({ config, store, mailer: config.production ? unconfiguredMailer : devMailer }).listen(config.port, () =>
  console.log(`API listening on http://localhost:${config.port}`),
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  });
}
