import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../../dictionaries";
import { CourseCard } from "@/components/CourseCard";
import { db } from "@/lib/db";
import { recommendLevels, type Level } from "@/lib/rules";
import { listCourses } from "@/lib/school";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The result of one attempt (no personal data is stored with it): the level, the score and the courses that fit. */
export default async function TestResult({ params }: PageProps<"/[lang]/test/result/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const a = await db.testAttempt.findUnique({ where: { id } });
  if (!a) notFound();
  const d = await getDictionary(lang);
  const t = d.test;
  const rec = recommendLevels(a.level as Level);
  const courses = (await listCourses({ language: a.language })).rows.filter((c) => rec.includes(c.level as Level));
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <p className="eyebrow">{d.lang[a.language as "en"]}</p>
      <h1 className="mt-2 text-5xl" data-testid="result-level">{t.resultTitle.replace("{level}", a.level)}</h1>
      <p className="mt-1 text-xl font-bold">{d.level[a.level as "A1"]}</p>
      <p className="mt-2 text-lg">{d.levelDesc[a.level as "A1"]}</p>
      <p className="mt-4" data-testid="result-score">{t.resultScore.replace("{correct}", String(a.correct)).replace("{total}", String(a.total)).replace("{language}", d.lang[a.language as "en"])}</p>
      <p className="mt-1 text-sm text-muted">{t.resultHow}</p>
      <h2 className="mt-10 text-3xl">{t.recommended}</h2>
      {courses.length === 0 ? <p className="mt-3 text-muted" data-testid="no-courses">{t.noCourses}</p> : (
        <ul className="mt-5 grid gap-6 md:grid-cols-2" data-testid="recommended">
          {courses.map((c) => (
            <li key={c.id}>
              <CourseCard c={c} lang={lang} d={d} level={3} />
              <p className="mt-2"><Link className="font-bold underline underline-offset-4" href={`/${lang}/courses/${c.slug}?placement=${a.level}#enrol`} data-testid="enrol-with-level">{t.enrolWith}</Link></p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-10"><Link className="btn btn-ghost" href={`/${lang}/test/${a.language}`}>{t.again}</Link></p>
    </div>
  );
}
