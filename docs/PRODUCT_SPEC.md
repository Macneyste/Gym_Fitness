# Product specification

## Purpose
Help people training without a coach know what to do today, how to do it, how much, how long to rest, how to record
it, and how to improve. Independent web platform; no partner gym required.

**Audience:** Somali-speaking adult beginners and intermediates, on phones and desktops, often with weak internet.

## Surfaces
Public website, member app, admin dashboard, sharing one API.

## Initial release scope
- Accounts, short onboarding, goals (cutting, bulking, maintenance, general fitness).
- Exercise library with bilingual guidance.
- Deterministic plans: 2-3 days full body A/B, 4 days upper/lower.
- Active workout logging with rest timer, substitutions and progression suggestions.
- Nutrition estimates, recipes, food logging; weight logs and weekly check-ins.
- Admin content workflow: Draft → Reviewed → Published → Archived.
- PWA with offline workout logging.

## Out of scope for the initial release
Gym memberships, class booking, coach services, staff check-in, QR access, payments. They must not appear as
unfinished controls.

## Principles
- Never present sample data as user activity, or invent testimonials, prices, partnerships or credentials.
- Targets are estimates. Pain is not progress. No diagnosis or rehabilitation plans.
- Adults only. Collect only what a feature needs.
- Missed workouts are never stacked into a catch-up day.

## Current behaviour (Milestones 1-3)
- Nutrition: see [NUTRITION.md](NUTRITION.md). Body measurements and allergies are asked on the Meals tab only.
- Onboarding collects language, adult confirmation, goal, experience, 2-4 weekdays, session length, equipment and
  excluded movements. Food preferences beyond allergies are not collected yet.
- The goal is stored but does not yet change the training plan.
- Plans: beginner 2 sets, intermediate 3; rep range 8-12 (core 6-12); 30/45/60 minutes cap 4/5/6 exercises.
  Slots without a compatible exercise are reported, not filled.
- Progression: no starting load is guessed. All planned sets at the top of the range, and not "hard", suggests
  +2.5 kg (+1 kg under 10 kg). More than 14 days since last time suggests about 10% less. Reported pain stops
  suggestions for that exercise. The user can always type a different weight.
- The next workout rotates by completed sessions in the active plan.

These rules are initial templates and require review by a qualified coach.
