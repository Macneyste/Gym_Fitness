# Deployment

Nothing has been deployed. This is not ready for real users (see README limitations).

## Build and run
```sh
npm ci
npm run build
NODE_ENV=production node apps/api/dist/seed.js   # inserts unreviewed starter content
npm start
```
The production server does not seed on startup. `argon2` ships prebuilt binaries; npm 11+ may warn about blocked
install scripts. Check on the target platform that the API starts.

## Environment
Validated at startup. `SESSION_SECRET` (32+ random characters) is required. Set `MONGODB_URI`, `WEB_ORIGIN`
(exact public origin), `API_PORT`, and `TRUST_PROXY=1` behind one reverse proxy. Keep secrets out of source control.

## Requirements
- HTTPS (secure cookies are not set over plain HTTP).
- Reverse proxy forwarding `/` and `/api` to the Node process, with `X-Forwarded-Proto`.
- Managed or secured MongoDB with authentication. Login sessions persist there.
- Backups: scheduled `mongodump` or provider snapshots, stored separately. Define how long they are kept, including
  how deleted accounts age out.
- Restore: restore into a new database (`mongorestore`), verify, then repoint `MONGODB_URI`. Rehearse before launch.
- Health check: `GET /api/health`.
- Logging and error monitoring: only console output exists today.
- Object storage: needed once media exists. Never rely on an ephemeral server disk.
- Email: no production provider is implemented; reset mail is dropped in production.
- Rate limits are per process; use a shared store before running several instances.

Check current limits of any free tier before depending on it.
