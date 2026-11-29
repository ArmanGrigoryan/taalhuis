import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { cancelAction } from "../actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { canEnrol, courseDates, nextLesson } from "@/lib/rules";
import { getEnrolment } from "@/lib/school";
import { formatWhen, pick } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The student's private enrolment page: status (refreshes itself, so a promotion from the waiting list shows up), lesson dates and cancel. */
export default async function EnrolmentPage({ params, searchParams }: PageProps<"/[lang]/enrolment/[token]">) {
  const { lang, token } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const e = await getEnrolment(token);
  if (!e) notFound();
  const d = await getDictionary(lang);
  const t = d.enrolment;
  const c = e.course;
  const dates = courseDates(c.startDate, c.weeks, c.startMinute);
  const next = nextLesson(dates, new Date());
  const cancellable = e.status !== "CANCELLED" && canEnrol({ published: true }, dates, new Date());
  const tone = e.status === "ENROLLED" ? "bg-[#d9f0df]" : e.status === "WAITLIST" ? "bg-sun" : "bg-[#eceae4]";
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <AutoRefresh seconds={8} />
      <h1 className="text-5xl">{t.title}</h1>
      {sp.new && <p className="mt-3 font-bold text-ok" role="status">{t.new}</p>}
      {sp.cancelled && <p className="mt-3 font-bold" role="status">{t.cancelledNow}</p>}
      {sp.err && <p className="err" role="alert">{t.err}</p>}
      <section className={`card mt-6 ${tone}`} aria-labelledby="st">
        <h2 id="st" className="text-3xl" data-testid="enrol-status">{t[e.status]}</h2>
        <p className="mt-2 font-semibold">{e.status === "ENROLLED" ? t.enrolledNote : e.status === "WAITLIST" ? t.waitNote : t.cancelledNote}</p>
        <p className="mt-3 font-mono font-bold" data-testid="enrol-ref">{t.reference.replace("{no}", String(e.enrolNo))}</p>
        {e.placement && <p className="text-sm">{t.level.replace("{level}", e.placement)}</p>}
      </section>
      <div className="card mt-6">
        <p className="eyebrow">{pick(c, "title", lang)}</p>
        <p className="mt-1 font-bold">{next ? formatWhen(next.at, lang) : formatWhen(dates[0], lang)}</p>
        <Link className="mt-2 inline-block underline underline-offset-4" href={`/${lang}/courses/${c.slug}`}>{d.courses.back}</Link>
      </div>
      <div className="mt-6">
        {cancellable && <form action={cancelAction.bind(null, lang, e.token)}><button className="btn btn-danger" data-testid="cancel">{t.cancel}</button></form>}
        {e.status !== "CANCELLED" && !cancellable && <p className="text-sm font-semibold">{t.tooLate}</p>}
      </div>
      <p className="mt-8 text-sm text-muted">{t.keep} <span className="break-all font-mono">/{lang}/enrolment/{token}</span></p>
    </div>
  );
}
