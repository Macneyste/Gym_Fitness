# GymHage (working name)

Workout guidance for adults who train without a personal coach. Somali by default, English as an alternative.
MERN: MongoDB + Mongoose, Express + TypeScript, React + Vite.

**Status: Milestones 1 to 3 of 6.** Workouts, meals, body weight and weekly check-ins work end to end. Admin screens,
the full public site, PWA/offline reload and data export/deletion are **not built yet**. See [the plan](docs/IMPLEMENTATION_PLAN.md).

> Exercise guidance, program templates and Somali text are **unreviewed drafts**. A qualified coach and a Somali
> translator need to review them before real users rely on them.

## Setup

Requires Node 22 or newer (developed on Node 26) and npm. No MongoDB install is needed for development:
`npm run db` downloads a `mongod` binary on first use.

```sh
npm install
npm run dev        # database + API (:4000) + web (:5173)
```

Open http://localhost:5173. In development the API inserts the starter content on startup.

Or run each part in its own terminal: `npm run db`, `npm run dev:api`, `npm run dev:web`.

Development data is kept outside the project folder (`%LOCALAPPDATA%\gymhage\mongo`), because cloud-sync tools
such as OneDrive can corrupt live database files. To use your own MongoDB, set `MONGODB_URI`.

Configuration is optional in development. To change it, copy `.env.example` to `apps/api/.env`.
Without `SESSION_SECRET`, everyone is signed out whenever the API restarts.

Password reset mail is written to `apps/api/.dev-mail/`. No real email is sent.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run seed` | Insert missing starter content (database must be running) |
| `npm run make-admin -w @gymhage/api -- you@example.com` | Give an existing account the admin role |
| `npm run typecheck` | TypeScript checks |
| `npm test` | Unit and API integration tests |
| `npm run test:e2e` | Browser tests (uses installed Microsoft Edge; set `E2E_CHANNEL=chrome` for Chrome) |
| `npm run build` | Production build of API and web |
| `npm start` | Run the built API, which also serves the web app when `NODE_ENV=production` |

## Documentation

[Product spec](docs/PRODUCT_SPEC.md) · [Architecture](docs/ARCHITECTURE.md) · [Plan](docs/IMPLEMENTATION_PLAN.md) ·
[API](docs/API.md) · [Nutrition](docs/NUTRITION.md) · [Content policy](docs/CONTENT_POLICY.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md)

## Known limitations

- Reloading the page needs the web server to be reachable (no service worker yet). Workout entries made offline
  are kept in IndexedDB and sync when the connection returns, while the page is open or on the next app open.
- Starting a workout and signing in need a connection. No guest mode yet.
- No email verification and no production email provider.
- No account export or deletion yet. Do not collect real users' data before this exists.
- No exercise images or videos; text guidance only.
- Meal logging needs a connection. Recipes and food values are unreviewed estimates.
- Allergy filtering depends on a short allergen list; users must still check labels.
- Rate limits are held in memory (single API instance only).
- No rest-timer notifications.
- Browser storage can be cleared or evicted, which loses unsynced entries.
