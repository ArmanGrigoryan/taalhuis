import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { submitTestAction } from "../actions";
import { validLanguage } from "@/lib/rules";
import { testQuestions } from "@/lib/school";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Placement test", robots: { index: false, follow: true } };

/** The test itself. The questions are written in the language being tested, so each block carries that language for screen readers. */
export default async function TestPage({ params, searchParams }: PageProps<"/[lang]/test/[language]">) {
  const { lang, language } = await params;
  if (!hasLocale(lang) || !validLanguage(language)) notFound();
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.test;
  const qs = await testQuestions(language);
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <p><Link className="font-bold underline underline-offset-4" href={`/${lang}/test`}>← {d.nav.test}</Link></p>
      <h1 className="mt-4 text-4xl">{t.start.replace("{language}", d.lang[language as "en"])}</h1>
      <p className="mt-2 text-muted">{t.hint}</p>
      {sp.err && <p className="err" role="alert">{t.error}</p>}
      {qs.length === 0 ? <p className="mt-6" data-testid="no-questions">{t.noQuestions}</p> : (
        <form action={submitTestAction.bind(null, lang, language)} className="mt-8 grid gap-6" data-testid="test-form">
          {qs.map((q) => (
            <fieldset key={q.id} className="card" lang={language} data-testid="question">
              <legend className="px-1 text-sm font-bold text-muted" lang={lang}>{t.question.replace("{n}", String(q.position)).replace("{total}", String(qs.length))}</legend>
              <p className="display text-xl">{q.prompt}</p>
              <div className="mt-3 grid gap-2">
                {q.options.map((o, i) => (
                  <label key={o} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border-2 border-line bg-white px-3 py-2 has-[:checked]:border-brass has-[:checked]:bg-[#e3f2f3]">
                    <input type="radio" name={`q${q.position}`} value={i} className="h-5 w-5 accent-[#0b6f79]" /> {o}
                  </label>
                ))}
                <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted">
                  <input type="radio" name={`q${q.position}`} value="" defaultChecked className="h-5 w-5 accent-[#0b6f79]" /> <span lang={lang}>{t.skip}</span>
                </label>
              </div>
            </fieldset>
          ))}
          <button className="btn w-fit" data-testid="test-submit">{t.submit}</button>
        </form>
      )}
    </div>
  );
}
