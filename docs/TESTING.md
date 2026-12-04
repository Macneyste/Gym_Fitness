# Testing

```sh
npm run typecheck
npm test            # downloads a test mongod on first run
npm run test:e2e    # starts its own in-memory database, API (:4100) and web (:5183)
npm run build
```

## Covered
- **Rules:** equipment, experience and exclusion filtering, determinism, progression, pain, breaks, replay and
  conflict decisions, substitute allow-list.
- **API (Supertest, real mongod):** registration, login, logout, cookie flags, generic errors, CSRF and Origin,
  role and operator injection, admin restriction, single-use reset and session revocation, ownership,
  duplicate operations, stale writes, history preservation.
- **Nutrition:** formula, floors, refusals, trend thresholds, adjustment rules, portions, recipe totals, historical
  snapshots, duplicate meal logs, isolation between users, future dates.
- **Web:** offline retry with a stable operation id, conflict choice, timestamp timers.
- **Browser (Edge, phone viewport):** register → onboard → start → log → refresh → lose network → log → reconnect →
  refresh → finish → progress; no duplicate sessions; discard; sign-out clears local data; no horizontal overflow on
  the screens visited; basic keyboard focus; Somali default.

## Not covered
- Component tests with React Testing Library.
- Rate-limit behaviour, password change, session expiry by time.
- Password reset screens in the browser.
- Reload while offline (not supported yet).
- A formal accessibility audit (contrast, screen readers, text resizing).
- Real devices, Safari, Firefox, load and performance.
- Accepting a proposed calorie change through the API with real history (the rule is unit tested).
