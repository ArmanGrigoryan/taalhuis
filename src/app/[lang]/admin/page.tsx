import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { AutoRefresh } from "@/components/AutoRefresh";
import { stats } from "@/lib/school";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function Dashboard({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang);
  if (user.role === "TEACHER") redirect(`/${lang}/admin/my`);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.dashboard;
  const s = await stats();
  const max = Math.max(1, ...s.distribution.map((x) => x.n));
  const cards: [string, string, string][] = [
    [t.enrolled, String(s.enrolled), "stat-enrolled"], [t.waiting, String(s.waiting), "stat-waiting"], [t.cancelled, String(s.cancelled), "stat-cancelled"],
    [t.attempts, String(s.attempts), "stat-attempts"], [t.messages, String(s.openMessages), "stat-messages"],
  ];
  return (
    <div>
      <AutoRefresh seconds={15} />
      <h1 className="text-4xl">{t.title}</h1>
      {sp.forbidden && <p className="err mt-3" role="alert">{d.admin.forbidden}</p>}
      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map(([label, value, id]) => <div key={id} className="card !p-4"><dt className="text-sm text-muted">{label}</dt><dd className="display mt-1 text-4xl" data-testid={id}>{value}</dd></div>)}
      </dl>
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="cs">
          <h2 id="cs" className="text-2xl">{t.courses}</h2>
          <ul className="mt-3 grid gap-3" data-testid="course-fill">
            {s.courses.map((c) => (
              <li key={c.id} className="card !p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><Link className="font-bold underline underline-offset-4" href={`/${lang}/admin/courses/${c.id}`}>{pick(c, "title", lang)}</Link><span className="lvl lvl-B1">{c.level}</span></div>
                <div className="progress mt-2" role="img" aria-label={`${c.enrolled}/${c.capacity}`}><div style={{ width: `${Math.min(100, Math.round((c.enrolled / c.capacity) * 100))}%` }} /></div>
                <p className="mt-1 flex justify-between text-sm font-semibold"><span>{t.fill.replace("{taken}", String(c.enrolled)).replace("{cap}", String(c.capacity))}</span>{c.waiting > 0 && <span>{d.courses.waiting.replace("{n}", String(c.waiting))}</span>}</p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="lv">
          <h2 id="lv" className="text-2xl">{t.levels}</h2>
          <ul className="mt-3 grid gap-2" data-testid="distribution">
            {s.distribution.map((x) => (
              <li key={x.level} className="flex items-center gap-3" data-level={x.level}>
                <span className={`lvl lvl-${x.level}`}>{x.level}</span>
                <div className="progress flex-1" role="img" aria-label={`${x.level}: ${x.n}`}><div style={{ width: `${Math.round((x.n / max) * 100)}%` }} /></div>
                <span className="w-8 text-right font-bold">{x.n}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
