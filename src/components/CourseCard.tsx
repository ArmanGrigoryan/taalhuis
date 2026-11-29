import Link from "next/link";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import { formatMinute, seatsLeft, weekdayOf } from "@/lib/rules";
import type { CourseView } from "@/lib/school";
import { formatPrice, pick, type Lang } from "@/lib/site";

const dateFmt = (d: Date, lang: Lang) => new Intl.DateTimeFormat(`${lang}-BE`, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);

export function LevelPill({ level, d }: { level: string; d: Dictionary }) {
  return <span className={`lvl lvl-${level}`} title={d.level[level as "A1"]}>{level}</span>;
}
export function LangBadge({ language, d }: { language: string; d: Dictionary }) {
  return <span className={`lang-badge lang-${language}`} role="img" aria-label={d.lang[language as "en"]}>{language}</span>;
}

export function CourseCard({ c, lang, d, level = 3 }: { c: CourseView; lang: Lang; d: Dictionary; level?: 2 | 3 }) {
  const H = level === 2 ? "h2" : "h3";
  const left = seatsLeft(c.capacity, c.enrolled);
  const t = d.courses;
  return (
    <Link href={`/${lang}/courses/${c.slug}`} className={`bubble pal-${c.palette} flex h-full flex-col p-5`} data-testid="course-card" data-slug={c.slug} data-language={c.language} data-level={c.level}>
      <div className="flex items-center justify-between gap-2"><LangBadge language={c.language} d={d} /><LevelPill level={c.level} d={d} /></div>
      <H className="mt-4 text-2xl">{pick(c, "title", lang)}</H>
      <p className="mt-1 text-sm">{pick(c, "summary", lang)}</p>
      <p className="mt-3 text-sm font-bold">{t.weeksLine.replace("{weeks}", String(c.weeks)).replace("{day}", d.day[String(weekdayOf(c.startDate)) as "1"]).replace("{time}", formatMinute(c.startMinute))}</p>
      <p className="text-sm">{d.mode[c.mode]} · {c.state === "RUNNING" && c.next ? t.running.replace("{n}", String(c.next.index + 1)).replace("{total}", String(c.weeks)) : t.starts.replace("{date}", dateFmt(c.startDate, lang))}</p>
      <div className="mt-auto pt-4">
        <p className="flex items-center justify-between text-sm font-bold">
          <span data-testid="seats-left">{left === 0 ? t.full : left === 1 ? t.oneSeatLeft : t.seatsLeft.replace("{n}", String(left))}</span>
          <span className="display text-lg">{formatPrice(c.priceCents, lang)}</span>
        </p>
        <div className="progress mt-2" role="img" aria-label={`${c.enrolled}/${c.capacity}`}><div style={{ width: `${Math.min(100, Math.round((c.enrolled / c.capacity) * 100))}%` }} /></div>
      </div>
    </Link>
  );
}
