import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { EnrolForm } from "../EnrolForm";
import { LangBadge, LevelPill } from "@/components/CourseCard";
import { LEVELS, canEnrol, formatMinute, seatsLeft, validLevel, weekdayOf } from "@/lib/rules";
import { getCourse } from "@/lib/school";
import { alternates, formatPrice, formatWhen, pick } from "@/lib/site";

export const dynamic = "force-dynamic";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ params }: PageProps<"/[lang]/courses/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) return {};
  const c = await getCourse(slug);
  if (!c) return {};
  const title = `${pick(c, "title", lang)} – Taalhuis`;
  return { title, description: pick(c, "summary", lang), alternates: alternates(lang, `/courses/${slug}`), openGraph: { title, description: pick(c, "summary", lang) } };
}

export default async function CoursePage({ params, searchParams }: PageProps<"/[lang]/courses/[slug]">) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const c = await getCourse(slug);
  if (!c) notFound();
  const d = await getDictionary(lang);
  const t = d.courses;
  const now = new Date();
  const open = canEnrol(c, c.dates, now);
  const left = seatsLeft(c.capacity, c.enrolled);
  const full = left === 0 || c.waiting > 0;
  const placement = validLevel(one(sp.placement)) ? one(sp.placement) : "";
  const deadline = c.dates[1] ?? c.dates[0];
  const ld = { "@context": "https://schema.org", "@type": "Course", name: pick(c, "title", lang), description: pick(c, "summary", lang), provider: { "@type": "Organization", name: "Taalhuis (demo)" }, inLanguage: c.language, educationalLevel: c.level,
    hasCourseInstance: { "@type": "CourseInstance", courseMode: c.mode === "ONLINE" ? "online" : "onsite", startDate: c.dates[0].toISOString(), endDate: c.dates[c.dates.length - 1].toISOString() }, offers: { "@type": "Offer", price: (c.priceCents / 100).toFixed(2), priceCurrency: "EUR" } };
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <p><Link className="font-bold underline underline-offset-4" href={`/${lang}/courses`}>← {t.back}</Link></p>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <div className={`bubble pal-${c.palette} p-6 md:p-10`}>
            <div className="flex items-center gap-3"><LangBadge language={c.language} d={d} /><LevelPill level={c.level} d={d} /><span className="font-bold">{d.level[c.level]}</span></div>
            <h1 className="mt-4 text-4xl md:text-5xl" data-testid="course-title">{pick(c, "title", lang)}</h1>
            <p className="mt-3 text-lg">{pick(c, "summary", lang)}</p>
          </div>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="card !p-4"><dt className="eyebrow">{t.teacher}</dt><dd className="mt-1 font-bold">{c.teacher?.name ?? "–"}</dd></div>
            <div className="card !p-4"><dt className="eyebrow">{t.price}</dt><dd className="mt-1 font-bold">{formatPrice(c.priceCents, lang)}</dd></div>
            <div className="card !p-4"><dt className="eyebrow">{d.day[String(weekdayOf(c.startDate)) as "1"]}</dt><dd className="mt-1 font-bold">{formatMinute(c.startMinute)} · {t.duration.replace("{min}", String(c.durationMin))}</dd></div>
            <div className="card !p-4"><dt className="eyebrow">{t.mode}</dt><dd className="mt-1 font-bold">{d.mode[c.mode]}</dd></div>
          </dl>
          <h2 className="mt-8 text-2xl">{t.lessons}</h2>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="lessons">
            {c.dates.map((x, i) => <li key={x.toISOString()} className="rounded-xl border-2 border-line bg-white px-3 py-2 text-sm"><strong>{t.lessonN.replace("{n}", String(i + 1))}</strong> · {formatWhen(x, lang)}</li>)}
          </ol>
        </div>

        <aside id="enrol" aria-label={t.back} className="card self-start">
          <div className="progress" role="img" aria-label={`${c.enrolled}/${c.capacity}`}><div style={{ width: `${Math.min(100, Math.round((c.enrolled / c.capacity) * 100))}%` }} /></div>
          <p className="mt-2 flex justify-between text-sm font-bold">
            <span data-testid="seats-left">{left === 0 ? t.full : left === 1 ? t.oneSeatLeft : t.seatsLeft.replace("{n}", String(left))}</span>
            {c.waiting > 0 && <span data-testid="waiting">{t.waiting.replace("{n}", String(c.waiting))}</span>}
          </p>
          <div className="mt-5">
            {c.state === "FINISHED" ? <p className="font-bold" data-testid="finished">{t.finished}</p> : open ? (
              <>
                <p className="mb-4 text-sm text-muted">{t.deadline.replace("{when}", formatWhen(deadline, lang))}</p>
                <EnrolForm lang={lang} courseId={c.id} d={d.enrol} errors={d.enrerr} waitlist={full} levels={LEVELS.map((l) => ({ value: l, label: `${l} – ${d.level[l]}` }))} defaultPlacement={placement} />
              </>
            ) : <p className="font-bold" data-testid="closed-note">{t.closed}</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
