# PROJECT_STATUS – 024 Taalhuis (Language School Website)

**Status:** complete except the limitations below.

## Links
- Repo: https://github.com/ArmanGrigoryan/taalhuis (branch `main`)
- Live demo: https://taalhuis.vercel.app (Vercel Hobby + Neon free Postgres)
- Demo logins (fake, password `demo1234`): `owner@taalhuis.demo`, `staff@taalhuis.demo`, `teacher@taalhuis.demo`, `teacher2@taalhuis.demo`, `teacher3@taalhuis.demo`

## Architecture
Course (weekly: start date, weeks, Brussels start minute, capacity, price, format, teacher) / Enrolment (ENROLLED, WAITLIST, CANCELLED; private token; optional placement level) / Teacher (linked to a TEACHER login) / TestQuestion (per language, written in that language) / TestAttempt / Message / ActivityLog. Pure rules in `src/lib/rules.ts` (CEFR placement, scoring and validation of submissions, course dates across DST, course state, enrolment deadline, capacity and FIFO promotion); `src/lib/school.ts` is the service layer with per-course advisory locks. Database: partial unique index (one active enrolment per email and course) and CHECK constraints.

## Verified (actually run)
- `npx vitest run`: 33 passed (14 rules incl. the placement climb, malformed submissions, lesson dates across the March clock change; 19 integration incl. server-side scoring of perfect / skipped / guessed submissions, 10 simultaneous enrolments into 4 seats -> 4/6, FIFO promotion, deadline at the second lesson, capacity raise promotes, teacher roster permissions, filters and timetable).
- Playwright e2e locally: 8 passed (EN/NL/FR, SEO, JSON-LD, 404s; filters, search, pagination, finished courses hidden; the placement test end to end with C2 / A1 / B1 outcomes, recommendations and level prefill, right answers never in the page; timetable; enrol, duplicate, cancel, spam, full course shows the waiting list; owner creates a one-seat course and the waiting list promotes in order, capacity raise promotes, deletion guard; staff and teacher role limits; messages and dashboard).
- Playwright e2e against the production URL: 8 passed.
- `npm run build`, `npx tsc --noEmit`, `npx eslint src prisma` clean; `node scripts/check-i18n.mjs` ok (266 keys per language). axe-core scan: 0 violations on /en /nl /fr, courses, test start, the test itself, timetable, teachers, contact, login, privacy.

## Known limitations
- Free enrolment only (no payments, no emails); placement questions are seeded (no editor); the test is not an official CEFR assessment.
- Lighthouse not run. Demo and production share one Neon database; `npx prisma db seed` resets it (dates relative to the day it runs).
