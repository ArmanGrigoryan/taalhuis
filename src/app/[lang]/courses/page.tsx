import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { CourseCard } from "@/components/CourseCard";
import { LANGS, LEVELS, validLanguage, validLevel } from "@/lib/rules";
import { listCourses } from "@/lib/school";
import { alternates } from "@/lib/site";

export const dynamic = "force-dynamic";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ params }: PageProps<"/[lang]/courses">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.coursesTitle, description: d.meta.coursesDesc, alternates: alternates(lang, "/courses") };
}

export default async function Courses({ params, searchParams }: PageProps<"/[lang]/courses">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.courses;
  const q = one(sp.q).slice(0, 60);
  const language = validLanguage(one(sp.language)) ? one(sp.language) : "";
  const level = validLevel(one(sp.level)) ? one(sp.level) : "";
  const mode = one(sp.mode) === "ONLINE" || one(sp.mode) === "ON_SITE" ? one(sp.mode) : "";
  const { rows, total, page, pages } = await listCourses({ q, language, level, mode, page: Number(one(sp.page)) || 1 });
  const href = (p: number) => {
    const qs = new URLSearchParams(Object.entries({ q, language, level, mode, page: p > 1 ? String(p) : "" }).filter(([, v]) => v));
    return `/${lang}/courses${qs.size ? `?${qs}` : ""}`;
  };
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="eyebrow">{d.nav.courses}</p>
      <h1 className="mt-2 text-5xl">{t.title}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">{t.lead}</p>
      <form method="get" role="search" className="card mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="filters">
        <div className="sm:col-span-2 lg:col-span-4"><label className="label" htmlFor="q">{t.search}</label><input id="q" name="q" defaultValue={q} className="field" maxLength={60} /></div>
        <div><label className="label" htmlFor="language">{t.language}</label><select id="language" name="language" defaultValue={language} className="field"><option value="">{t.anyLanguage}</option>{LANGS.map((l) => <option key={l} value={l}>{d.lang[l]}</option>)}</select></div>
        <div><label className="label" htmlFor="level">{t.level}</label><select id="level" name="level" defaultValue={level} className="field"><option value="">{t.anyLevel}</option>{LEVELS.map((l) => <option key={l} value={l}>{l} – {d.level[l]}</option>)}</select></div>
        <div><label className="label" htmlFor="mode">{t.mode}</label><select id="mode" name="mode" defaultValue={mode} className="field"><option value="">{t.anyMode}</option><option value="ONLINE">{d.mode.ONLINE}</option><option value="ON_SITE">{d.mode.ON_SITE}</option></select></div>
        <div className="flex items-end gap-3"><button className="btn" data-testid="apply">{t.apply}</button><Link className="btn btn-ghost" href={`/${lang}/courses`}>{t.reset}</Link></div>
      </form>
      <p className="mt-6 font-bold" data-testid="result-count" aria-live="polite">{t.results.replace("{n}", String(total))}</p>
      {total === 0 ? <p className="mt-4 text-muted" data-testid="empty">{t.empty}</p> : (
        <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="courses">
          {rows.map((c) => <li key={c.id}><CourseCard c={c} lang={lang} d={d} level={2} /></li>)}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-10 flex items-center justify-between gap-4" data-testid="pagination">
          {page > 1 ? <Link className="btn btn-ghost" href={href(page - 1)}>{t.prev}</Link> : <span />}
          <span className="text-sm font-bold">{t.page.replace("{p}", String(page)).replace("{n}", String(pages))}</span>
          {page < pages ? <Link className="btn btn-ghost" href={href(page + 1)}>{t.next}</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
