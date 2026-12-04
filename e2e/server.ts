// Test-only: throwaway in-memory database plus the API on its own port.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri('gymhage-e2e');
process.env.API_PORT = '4100';
process.env.WEB_ORIGIN = 'http://localhost:5183';
await import('../apps/api/src/server.ts');
