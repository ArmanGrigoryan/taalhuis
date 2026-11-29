import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { createCourseAction } from "../actions";
import { CourseForm } from "@/components/CourseForm";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { formatWhen, pick } from "@/lib/site";
import { courseDates } from "@/lib/rules";

export const dynamic = "force-dynamic";

export default async function CoursesAdmin({ params, searchParams }: PageProps<"/[lang]/admin/courses">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang, ["OWNER", "STAFF"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.co;
  const [rows, teachers, counts] = await Promise.all([
    db.course.findMany({ orderBy: { startDate: "desc" }, take: 100, include: { teacher: { select: { name: true } } } }),
    db.teacher.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.enrolment.groupBy({ by: ["courseId", "status"], where: { status: { in: ["ENROLLED", "WAITLIST"] } }, _count: true }),
  ]);
  const n = (id: string, st: string) => counts.find((c) => c.courseId === id && c.status === st)?._count ?? 0;
  return (
    <div>
      <h1 className="text-4xl">{t.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm" data-testid="courses">
          <caption className="sr-only">{t.title}</caption>
          <thead><tr className="border-b-2 border-charcoal"><th className="py-2">{t.titleF}</th><th>{t.level}</th><th>{t.when}</th><th>{t.seatsCol}</th><th>{t.teacher}</th><th> </th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-b border-line" data-testid="course-row" data-slug={c.slug}>
                <th scope="row" className="py-2 font-bold">{pick(c, "title", lang)}{c.published ? "" : " · —"}</th>
                <td><span className={`lvl lvl-${c.level}`}>{c.level}</span></td>
                <td>{formatWhen(courseDates(c.startDate, c.weeks, c.startMinute)[0], lang)}</td>
                <td>{n(c.id, "ENROLLED")}/{c.capacity}{n(c.id, "WAITLIST") > 0 ? ` (+${n(c.id, "WAITLIST")})` : ""}</td>
                <td>{c.teacher?.name ?? "–"}</td>
                <td><Link className="underline underline-offset-4" href={`/${lang}/admin/courses/${c.id}`}>{d.admin.open}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {user.role === "OWNER" && (
        <section className="card mt-8" aria-labelledby="new-co">
          <h2 id="new-co" className="mb-3 text-2xl">{t.new}</h2>
          <CourseForm d={d} action={createCourseAction.bind(null, lang)} teachers={teachers} submit={d.admin.create} idp="new" />
        </section>
      )}
    </div>
  );
}
