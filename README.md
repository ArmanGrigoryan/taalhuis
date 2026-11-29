# Taalhuis – language school in Antwerp

A demo language school for Dutch, French and English: a free placement test that scores on the server and recommends courses, a searchable course catalogue with live seats, a weekly timetable, enrolment with a fair waiting list, and a staff area where teachers see only their own groups.

All courses, teachers and prices are fictional. No emails are sent and no payments are taken (enrolment is free in this demo).

## Features

**Public site (EN / NL / FR)**
- **Placement test** (12 questions per language, written in the language being tested): the answers are scored on the server, the right answers never reach the browser. The level (A1–C2) is the highest level reached by passing every level in turn (at least half correct), so a lucky guess on a hard question cannot lift someone past a level they failed. The result recommends open courses of that level and the next one and pre-fills the enrolment form. Attempts store no personal data.
- Courses with filters (language, level, format), search, pagination and live seats; course pages list every lesson date (same weekday and Brussels clock time every week, correct across summer/winter time) and carry schema.org `Course` data.
- **Enrolment** until the second lesson starts (a student can still join after one trial lesson). If the course is full, or people are already waiting, you join the waiting list and move up automatically, first come first served. The private enrolment page refreshes itself, shows lesson info and lets you cancel.
- Weekly timetable, teachers, contact form (honeypot, per-email limits). Enrolment pages, test results, admin and login are `noindex`.

**Staff area (`/{lang}/admin`, roles OWNER, STAFF, TEACHER)**
- Dashboard: students enrolled, waiting lists, courses with fill bars, number of tests taken and results per CEFR level.
- Courses with rosters (staff can cancel a student), messages (handled/reopen). Owner: create/edit/delete courses (3 languages, start date, time, weeks, seats, price, format, teacher), teachers, activity log.
- **Teacher role:** sees only the courses they teach and the students in each group; other teachers' rosters are refused by the service.

## Rules (tested)
- **Capacity under concurrency:** enrolment runs under a per-course lock; 10 simultaneous enrolments into 4 seats give exactly 4 enrolled and 6 waiting. A late student can never jump the queue.
- Raising the seats promotes the waiting list; lowering them below the enrolled students is refused. A course with enrolled or waiting students cannot be deleted (unpublish it).
- One active enrolment per email and course (service + partial unique index on `(courseId, lower(email))`).
- Enrolling and cancelling online close when the second lesson starts; staff can still cancel afterwards.

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL + Prisma 7 · Auth.js v5 · Zod · Vitest · Playwright. Dictionaries are generated from `scripts/dictionary.py`; placement questions live in `prisma/questions.ts`.

## Run locally
```bash
npm install
cp .env.example .env        # fill in DATABASE_URL, DIRECT_URL, AUTH_SECRET
npx prisma migrate deploy
npx prisma db seed          # demo data and the 36 placement questions; also resets (dates relative to today)
npm run dev
```
Demo logins (fake, password `demo1234`): `owner@taalhuis.demo`, `staff@taalhuis.demo`, `teacher@taalhuis.demo` (Anna), `teacher2@…` (Julien), `teacher3@…` (Sofie).

## Tests
```bash
npx vitest run              # 14 rule unit tests + 19 integration tests (need the seeded questions in the configured database)
npm run build && npx playwright test
BASE_URL=https://your-deployment.vercel.app npx playwright test
node scripts/check-i18n.mjs
```

## Deploy
Vercel (Hobby) + Neon (free Postgres). Set `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, `NEXT_PUBLIC_SITE_URL`.

## Limitations
No payments or invoices, no emails, no admin editor for the placement questions (they are seeded), the test is a short multiple-choice screen and not an official CEFR assessment.
