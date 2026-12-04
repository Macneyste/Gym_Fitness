# Architecture

```
apps/api             Express 5 REST API, Mongoose models, domain rules
apps/web             React + Vite single-page app
packages/contracts   Zod request schemas and response types (browser-safe)
e2e                  Playwright tests
```

Same origin: web at `/`, API at `/api/v1`. Vite proxies `/api` in development; in production the API serves the
built web app. No CORS headers are sent.

## API layers
- `domain/`: pure functions (plan selection, progression, sync rules), tested without a database.
- `routes/`: validation, ownership, persistence.
- `models/`: Mongoose schemas and indexes.

## Security
- Passwords: argon2id. Sessions: server-side in MongoDB (`connect-mongo`), 14 days; cookie `HttpOnly`,
  `SameSite=Lax`, `Secure` in production. Session id regenerated on sign-in.
- Password reset or change increments `users.sessionVersion`, which invalidates older sessions.
- CSRF: per-session token in `x-csrf-token` on every non-GET request, plus an `Origin` check.
- Strict Zod schemas reject unknown fields, which blocks mass assignment and operator injection.
- Role and owner are read from the database. Another user's record returns 404.
- helmet headers, 100 kb body limit, rate limits on authentication, no request-body logging.
- Reset tokens are stored hashed, expire after 30 minutes and work once.

## Data
| Collection | Notes |
| --- | --- |
| users | unique email |
| resettokens | hashed token, TTL index |
| profiles | one per user |
| sessions | login sessions |
| exercises | unique slug `id`, status, version |
| programtemplates | unique `templateId` |
| userplans | snapshot of the generated plan; one active per user (partial unique index) |
| foods, recipes | published catalogue; recipe nutrition is computed on read |
| nutritiontargets | history of calculations with inputs and formula version |
| meallogs | nutrient snapshot; unique `userId + clientId` |
| weightlogs, weeklycheckins | unique per user and date / week |
| workoutsessions | bounded embedded exercises and sets; one open per user (partial unique index) |

A workout session copies its targets from the plan, so later plan edits do not rewrite history.
No transactions are used, so a standalone MongoDB works. Saving a profile writes the profile, language and plan
separately; repeating the save repairs a partial failure.

Schema changes: documents carry `schemaVersion` where evolution is expected. No migrations exist yet; add them as
scripts in `apps/api/scripts`.

## Workout synchronization
1. Each edit is written to IndexedDB (key `userId:sessionId`) before any request.
2. The client sends the full log state with `operationId` and `baseRevision`.
3. A failed request is retried with the **same** operation id (backoff 2 s to 60 s, on app open, and on `online`).
4. The server ignores an already-applied id (last 50 kept) and applies updates atomically on the revision.
5. A stale revision returns 409 with the server copy. The user chooses "keep mine" or "use server".
6. Completed or discarded sessions are immutable.

Sign-out warns about unsynced entries, then deletes that account's local data.

## Choices
TypeScript is pinned to 6.0 (7.0 is a newly rewritten compiler). No global state library.
Versions are locked in `package-lock.json`.
