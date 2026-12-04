# Implementation plan

| Milestone | Scope | Status |
| --- | --- | --- |
| 1 | Monorepo, TypeScript, design tokens, MongoDB, auth, authorization | Done, except email verification |
| 2 | Onboarding → plan → exercise → active workout → saved session → progress | Done |
| 3 | Exercise search (basic version done), program management, foods, recipes, meal logging, weight logs, check-ins | Not started |
| 4 | Admin dashboard, content review, media storage, translations, full public site | Not started (only an admin-guarded overview endpoint) |
| 5 | Service worker, manifest, offline reload, guest mode and migration, export/delete, accessibility and security review | Partly: offline workout queue only |
| 6 | Pilot testing, performance, production hardening, handoff | Not started |

## Next (Milestone 3)
1. Nutrition estimate: choose and document the formula, boundaries and formula version.
2. Curated food catalogue with source IDs; recipes with ingredient weights.
3. Meal logs that snapshot nutrition values; allergy filtering.
4. Weight logs with trend rules; weekly check-ins.
5. Meals tab in navigation (added only once it works).

## Needed from the owner
- A qualified coach to review exercises and templates, and a Somali translator to review text.
- Before launch: an email provider, object storage, hosting, and decisions on pricing and privacy policy.
