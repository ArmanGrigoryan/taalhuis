import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../../dictionaries";
import { cancelEnrolAction, deleteCourseAction, updateCourseAction } from "../../actions";
import { CourseForm } from "@/components/CourseForm";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { rosterFor } from "@/lib/school";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function CourseAdmin({ params, searchParams }: PageProps<"/[lang]/admin/courses/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang, ["OWNER", "STAFF"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.co;
  const found = await db.course.findUnique({ where: { id } });
  if (!found) notFound();
  const [{ roster }, teachers] = await Promise.all([rosterFor(id, user), db.teacher.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } })]);
  const promoted = Number(Array.isArray(sp.promoted) ? sp.promoted[0] : sp.promoted) || 0;
  return (
    <div>
      <p className="mb-2"><Link className="font-bold underline underline-offset-4" href={`/${lang}/admin/courses`}>← {t.back}</Link></p>
      <h1 className="text-4xl">{pick(found, "title", lang)}</h1>
      <p className="mt-1 text-sm"><Link className="underline underline-offset-4" href={`/${lang}/courses/${found.slug}`}>{t.view}</Link></p>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} extra={promoted ? d.admin.promoted.replace("{n}", String(promoted)) : undefined} />

      <h2 className="mt-6 text-2xl">{t.roster} ({roster.length})</h2>
      {roster.length === 0 ? <p className="mt-2 text-muted">{d.admin.empty}</p> : (
        <div className="card mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="roster">
            <caption className="sr-only">{t.roster}</caption>
            <thead><tr className="border-b-2 border-charcoal"><th className="py-2">#</th><th>{t.name}</th><th>{t.placement}</th><th>{t.status}</th><th> </th></tr></thead>
            <tbody>
              {roster.map((r) => (
                <tr key={r.id} className="border-b border-line" data-testid="roster-row" data-status={r.status}>
                  <td className="py-2 font-mono">#{r.enrolNo}</td><td>{r.name}<br /><span className="text-muted">{r.email}</span></td><td>{r.placement ?? "–"}</td><td className="font-bold">{d.admin.es[r.status]}</td>
                  <td><form action={cancelEnrolAction.bind(null, lang, id, r.id)}><button className="btn btn-ghost !min-h-[36px] !px-3 text-xs" data-testid="cancel-enrol">{t.cancelEnrol}</button></form></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {user.role === "OWNER" && (
        <>
          <section className="card mt-8" aria-labelledby="edit-co">
            <h2 id="edit-co" className="mb-3 text-2xl">{d.admin.edit}</h2>
            <CourseForm d={d} action={updateCourseAction.bind(null, lang, id)} c={found} teachers={teachers} submit={d.admin.save} idp="edit" />
          </section>
          <form action={deleteCourseAction.bind(null, lang, id)} className="mt-6">
            <button className="btn btn-danger" data-testid="delete-course">{d.admin.delete}</button>
            <p className="mt-1 text-xs text-muted">{t.deleteHint}</p>
          </form>
        </>
      )}
    </div>
  );
}
