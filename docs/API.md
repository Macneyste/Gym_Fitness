# API

Base path `/api/v1`. JSON. Session cookie `gh.sid`.
Every non-GET request needs `x-csrf-token`, obtained from `GET /auth/session`.
Schemas: `packages/contracts/src/index.ts`. Unknown fields are rejected.

Errors: `{ "error": { "code", "message" }, "fields"?: {path: message} }`
Codes: `validation_failed` 400, `unauthenticated` 401, `csrf_failed` / `bad_origin` / `forbidden` 403,
`not_found` 404, `revision_conflict` / `registration_failed` / `no_plan` 409, `rate_limited` 429.

| Method and path | Auth | Result |
| --- | --- | --- |
| GET `/auth/session` | none | `{user, csrfToken}` |
| POST `/auth/register` `{email,password,name,language}` | none | 201 `{user, csrfToken}` |
| POST `/auth/login` `{email,password}` | none | `{user, csrfToken}` |
| POST `/auth/logout` | none | 204 |
| POST `/auth/forgot-password` `{email}` | none | 202 always |
| POST `/auth/reset-password` `{token,password}` | none | `{ok}` |
| POST `/auth/change-password` `{currentPassword,newPassword}` | member | `{user, csrfToken}` |
| GET `/exercises`, `/exercises/:id` | none | published exercises (small catalogue, not paginated yet) |
| POST `/plans/preview` (profile body) | none | `{plan}`, nothing saved |
| GET, PUT `/profile` | member | profile; PUT also replaces the active plan |
| GET `/plans/current` | member | `{plan, nextDayIndex, openSessionId}` |
| POST `/workout-sessions` `{dayIndex}` | member | 201 new, or 200 the already open session |
| GET `/workout-sessions` | member | latest 50 summaries |
| GET, PUT `/workout-sessions/:id` | owner | full session |
| GET `/progress` | member | totals and per-exercise points (latest 100 sessions) |
| GET `/admin/overview` | admin | counts |
| GET `/api/health` (no `/v1`) | none | `{ok}` |

| GET `/foods`, `/recipes`, `/recipes/:id` | none | published catalogue with computed nutrition |
| GET, PUT `/allergies` | member | `{allergies}` |
| GET `/nutrition-targets/current` | member | `{target, proposal}` |
| POST `/nutrition-targets` | member | `{target, refusal}` |
| POST `/nutrition-targets/proposal/accept` or `/dismiss` | member | applies or hides the proposal |
| GET `/meal-logs?from&to` | member | entries |
| POST `/meal-logs` `{clientId,date,meal,kind,refId,grams}` | member | idempotent on `clientId`; nutrients computed by the server |
| DELETE `/meal-logs/:id` | owner | 204 |
| GET, PUT `/weight-logs`; DELETE `/weight-logs/:date` | member | one entry per date; GET includes `trend` |
| GET, PUT `/check-ins` | member | one per `weekStart` |

Planned, not built: sync (guest upload), admin content, export and deletion.

## Examples

```http
PUT /api/v1/profile
{ "language":"so", "isAdult":true, "goal":"general", "experience":"beginner",
  "weekdays":[1,4], "sessionMinutes":45, "equipment":["dumbbell","bench"], "excludedMovements":[] }
```

```http
PUT /api/v1/workout-sessions/66f0c0c0c0c0c0c0c0c0c0c0
{ "operationId":"6c0e7f0a-3a7e-4f0e-9d0a-1d2b3c4d5e6f", "baseRevision":0,
  "state": { "status":"active", "restEndsAt":null, "pausedAt":null, "pausedMs":0, "finishedAt":null, "feedback":"",
    "exercises":[ { "key":"x1", "exerciseId":"goblet-squat", "skipped":false, "pain":false, "effort":null, "note":"",
      "sets":[ {"reps":10,"weightKg":12.5,"warmup":false,"completedAt":"2026-01-01T10:00:00.000Z"} ] } ] } }
```
`state.exercises` must contain every exercise of the session; a substitute must be one of its `planned.alternatives`.
