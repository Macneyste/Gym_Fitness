import mongoose from 'mongoose';
import { loadConfig } from '../src/config.ts';
import { seedContent } from '../src/seed/run.ts';

await mongoose.connect(loadConfig().mongoUri);
await mongoose.syncIndexes();
console.log('Seeded starter content (unreviewed drafts):', await seedContent());
await mongoose.disconnect();
