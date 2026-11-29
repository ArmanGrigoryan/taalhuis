import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "./dictionaries";
import { CourseCard } from "@/components/CourseCard";
import { LEVELS, LANGS } from "@/lib/rules";
import { listCourses, publicTeachers } from "@/lib/school";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: { absolute: d.meta.homeTitle }, description: d.meta.homeDesc, alternates: alternates(lang), openGraph: { title: d.meta.homeTitle, description: d.meta.homeDesc } };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const h = d.home;
  const [upcoming, teachers] = await Promise.all([listCourses({ page: 1 }), publicTeachers()]);
  const ld = { "@context": "https://schema.org", "@type": "LanguageSchool", name: "Taalhuis (demo)", description: d.meta.homeDesc, areaServed: "Antwerp" };
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1.2fr_1fr] md:py-20">
        <div>
          <p className="eyebrow">{h.kicker}</p>
          <h1 className="mt-3 text-5xl md:text-7xl">{h.title}</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">{h.lead}</p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href={`/${lang}/test`} className="btn">{h.ctaTest}</Link>
            <Link href={`/${lang}/courses`} className="btn btn-ghost">{h.ctaCourses}</Link>
          </div>
        </div>
        <div className="grid gap-4" aria-labelledby="pick">
          <h2 id="pick" className="text-2xl">{h.pickLanguage}</h2>
          {LANGS.map((l) => (
            <Link key={l} href={`/${lang}/courses?language=${l}`} className={`bubble pal-${l === "en" ? "sea" : l === "nl" ? "sun" : "rose"} flex items-center gap-4 p-4`} data-testid={`lang-${l}`}>
              <span className={`lang-badge lang-${l}`} aria-hidden>{l}</span><span className="display text-2xl">{d.lang[l]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4" aria-labelledby="how">
        <h2 id="how" className="text-3xl md:text-4xl">{h.howTitle}</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {([["how1", "how1d"], ["how2", "how2d"], ["how3", "how3d"]] as const).map(([t, x], i) => (
            <li key={t} className="card"><span className="display text-4xl text-brass" aria-hidden>{i + 1}</span><h3 className="mt-1 text-xl">{h[t]}</h3><p className="mt-2 text-sm text-muted">{h[x]}</p></li>
          ))}
        </ol>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4" aria-labelledby="up">
        <div className="flex items-end justify-between gap-4">
          <h2 id="up" className="text-3xl md:text-4xl">{h.upcoming}</h2>
          <Link href={`/${lang}/courses`} className="font-bold underline underline-offset-4">{h.allCourses}</Link>
        </div>
        <ul className="mt-6 grid gap-6 md:grid-cols-3">
          {upcoming.rows.slice(0, 3).map((c) => <li key={c.id}><CourseCard c={c} lang={lang} d={d} /></li>)}
        </ul>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4" aria-labelledby="levels">
        <h2 id="levels" className="text-3xl md:text-4xl">{h.levelsTitle}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LEVELS.map((l) => (
            <li key={l} className="card flex items-start gap-4 !p-4"><span className={`lvl lvl-${l} mt-1`}>{l}</span><span><strong>{d.level[l]}</strong><br /><span className="text-sm text-muted">{d.levelDesc[l]}</span></span></li>
          ))}
        </ul>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4" aria-labelledby="teachers">
        <div className="flex items-end justify-between gap-4">
          <h2 id="teachers" className="text-3xl md:text-4xl">{h.teachersTitle}</h2>
          <Link href={`/${lang}/teachers`} className="font-bold underline underline-offset-4">{d.nav.teachers}</Link>
        </div>
        <ul className="mt-6 grid gap-6 md:grid-cols-3">
          {teachers.map((t) => <li key={t.id} className={`bubble pal-${t.palette} p-5`}><h3 className="text-xl">{t.name}</h3><p className="mt-1 text-sm">{pick(t, "bio", lang)}</p></li>)}
        </ul>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-4">
        <div className="card bg-sun text-center !py-12">
          <h2 className="text-3xl md:text-5xl">{h.ctaTitle}</h2>
          <p className="mx-auto mt-3 max-w-xl font-semibold">{h.ctaText}</p>
          <Link href={`/${lang}/test`} className="btn mt-6">{h.ctaTest}</Link>
        </div>
      </section>
    </div>
  );
}
