import "dotenv/config";
import pg from "pg";

const client = () => new pg.Client({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL });

/** Removes what an e2e run created (`since` = when the run started, for the test attempts it stored). */
export async function cleanup(since: Date) {
  const c = client();
  await c.connect();
  try {
    await c.query(`delete from "Course" where "titleEn" like 'E2E%'`); // enrolments cascade
    await c.query(`delete from "Enrolment" where email like '%@e2e.example'`);
    await c.query(`delete from "Message" where name like 'E2E%'`);
    await c.query(`delete from "TestAttempt" where "createdAt" >= $1`, [since]);
  } finally {
    await c.end();
  }
}

/** The slug of a seeded published course that has not started yet and still has at least 2 free seats. */
export async function openCourseSlug(): Promise<string> {
  const c = client();
  await c.connect();
  try {
    const r = await c.query(`select c.slug from "Course" c where c.published and c."titleEn" not like 'E2E%' and c."startDate" > current_date + 1
      and c.capacity - (select count(*) from "Enrolment" e where e."courseId" = c.id and e.status = 'ENROLLED') >= 2
      and not exists (select 1 from "Enrolment" e where e."courseId" = c.id and e.status = 'WAITLIST') order by c."startDate" limit 1`);
    return r.rows[0].slug as string;
  } finally {
    await c.end();
  }
}

/** The slug of a seeded course that is full with people waiting. */
export async function fullCourseSlug(): Promise<string> {
  const c = client();
  await c.connect();
  try {
    const r = await c.query(`select c.slug from "Course" c where c.published and c."startDate" > current_date + 1
      and c.capacity <= (select count(*) from "Enrolment" e where e."courseId" = c.id and e.status = 'ENROLLED')
      and exists (select 1 from "Enrolment" e where e."courseId" = c.id and e.status = 'WAITLIST') limit 1`);
    return r.rows[0].slug as string;
  } finally {
    await c.end();
  }
}

/** For every question of a language: its level, position and the index of the right option (the browser never gets this). */
export async function answerKey(language: string): Promise<{ position: number; level: string; correct: number; wrong: number }[]> {
  const c = client();
  await c.connect();
  try {
    const r = await c.query(`select position, level, correct, array_length(options, 1) as n from "TestQuestion" where language = $1 order by position`, [language]);
    return r.rows.map((x) => ({ position: x.position, level: x.level, correct: x.correct, wrong: (x.correct + 1) % x.n }));
  } finally {
    await c.end();
  }
}
