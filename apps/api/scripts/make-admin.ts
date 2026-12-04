// Usage: npm run make-admin -w @gymhage/api -- someone@example.com
import mongoose from 'mongoose';
import { loadConfig } from '../src/config.ts';
import { UserModel } from '../src/models/index.ts';

const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error('Provide the email of an existing user');
await mongoose.connect(loadConfig().mongoUri);
const r = await UserModel.updateOne({ email }, { role: 'admin', $inc: { sessionVersion: 1 } });
console.log(r.matchedCount ? 'Role updated. The user must sign in again.' : 'No such user.');
await mongoose.disconnect();
