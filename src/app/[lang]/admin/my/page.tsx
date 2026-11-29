import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { AutoRefresh } from "@/components/AutoRefresh";
import { db } from "@/lib/db";
import { coursesOfTeacher } from "@/lib/school";
import { requireUser } from "@/lib/session";
import { formatWhen, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

/** A teacher sees only the courses they teach and who is in each group. */
export default async function MyCourses({ params }: PageProps<"/[lang]/admin/my">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang);
  const d = await getDictionary(lang);
  const t = d.admin.my;
  const courses = (await coursesOfTeacher(user.id)).filter((c) => c.state !== "FINISHED");
  const rosters = await db.enrolment.findMany({ where: { courseId: { in: courses.map((c) => c.id) }, status: "ENROLLED" }, orderBy: { createdAt: "asc" } });
  return (
    <div>
      <AutoRefresh seconds={30} />
      <h1 className="text-4xl">{t.title}</h1>
      <p className="mt-1 text-muted">{t.lead}</p>
      {courses.length === 0 ? <p className="mt-6 text-lg text-muted" data-testid="none">{t.none}</p> : (
        <ul className="mt-6 grid gap-5" data-testid="my-courses">
          {courses.map((c) => {
            const students = rosters.filter((r) => r.courseId === c.id);
            return (
              <li key={c.id} className="card" data-testid="my-course">
                <div className="flex flex-wrap items-center gap-3"><span className={`lvl lvl-${c.level}`}>{c.level}</span><h2 className="text-2xl">{pick(c, "title", lang)}</h2></div>
                {c.next && <p className="mt-1 font-semibold">{t.next.replace("{when}", formatWhen(c.next.at, lang))}</p>}
                {students.length === 0 ? <p className="mt-2 text-sm text-muted">{t.noStudents}</p> : (
                  <ul className="mt-3 grid gap-1 sm:grid-cols-2" data-testid="students">{students.map((s) => <li key={s.id} className="rounded-xl border-2 border-line px-3 py-2 text-sm" data-testid="student"><strong>{s.name}</strong>{s.placement ? <span className="text-muted"> · {s.placement}</span> : null}</li>)}</ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
