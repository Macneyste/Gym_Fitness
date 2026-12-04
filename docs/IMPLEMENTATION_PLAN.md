# Implementation plan

| Milestone | Scope | Status |
| --- | --- | --- |
| 1 | Monorepo, TypeScript, design tokens, MongoDB, auth, authorization | Done, except email verification |
| 2 | Onboarding → plan → exercise → active workout → saved session → progress | Done |
| 3 | Exercise search, foods, recipes, meal logging, weight logs, check-ins | Done. Program management moves to the admin dashboard (4) |
| 4 | Admin dashboard, content review, media storage, translations, full public site | Not started (only an admin-guarded overview endpoint) |
| 5 | Service worker, manifest, offline reload, guest mode and migration, export/delete, accessibility and security review | Partly: offline workout queue only |
| 6 | Pilot testing, performance, production hardening, handoff | Not started |

## Next (Milestone 4)
1. Admin dashboard: exercises, templates, foods, recipes, with the review workflow and audit events.
2. Media upload with a local storage adapter.
3. Public pages: programs, nutrition, pricing, about, help, for gyms.

## Needed from the owner
- A qualified coach to review exercises and templates, and a Somali translator to review text.
- Before launch: an email provider, object storage, hosting, and decisions on pricing and privacy policy.
