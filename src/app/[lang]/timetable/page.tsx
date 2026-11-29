import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { LangBadge, LevelPill } from "@/components/CourseCard";
import { formatMinute } from "@/lib/rules";
import { timetable } from "@/lib/school";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/timetable">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.timetableTitle, description: d.meta.timetableDesc, alternates: alternates(lang, "/timetable") };
}

/** The week at a glance: one column per weekday with the courses that meet that day, earliest first. */
export default async function Timetable({ params }: PageProps<"/[lang]/timetable">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const byDay = await timetable();
  const days = [1, 2, 3, 4, 5, 6, 7] as const;
  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <p className="eyebrow">{d.nav.timetable}</p>
      <h1 className="mt-2 text-5xl">{d.timetable.title}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">{d.timetable.lead}</p>
      <div className="mt-8 grid gap-4 md:grid-cols-4 xl:grid-cols-7" data-testid="timetable">
        {days.map((day) => (
          <section key={day} aria-labelledby={`d${day}`} className="card !p-3" data-testid="day" data-day={day}>
            <h2 id={`d${day}`} className="text-lg">{d.day[String(day) as "1"]}</h2>
            {(byDay.get(day) ?? []).length === 0 ? <p className="mt-2 text-sm text-muted">{d.timetable.empty}</p> : (
              <ul className="mt-2 grid gap-2">
                {(byDay.get(day) ?? []).map((c) => (
                  <li key={c.id}>
                    <Link href={`/${lang}/courses/${c.slug}`} className={`bubble pal-${c.palette} block p-3 text-sm`} data-testid="slot">
                      <span className="font-mono font-bold">{formatMinute(c.startMinute)}</span>
                      <span className="mt-1 flex items-center gap-2"><LangBadge language={c.language} d={d} /><LevelPill level={c.level} d={d} /></span>
                      <span className="mt-1 block font-bold leading-tight">{pick(c, "title", lang)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
