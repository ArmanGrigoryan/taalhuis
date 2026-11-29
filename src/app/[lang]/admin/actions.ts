"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, type Role } from "@/lib/session";
import { SchoolError, cancelByStaff, createCourse, createTeacher, deleteCourse, setMessageHandled, updateCourse, updateTeacher } from "@/lib/school";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const on = (fd: FormData, k: string) => fd.get(k) === "on";
const STAFF: Role[] = ["OWNER", "STAFF"];

/** Runs a service call; a SchoolError becomes a code in the URL so the page shows a translated message. */
async function run(lang: string, path: string, roles: Role[] | undefined, fn: (actor: string) => Promise<unknown>, o: { after?: string } = {}) {
  const user = await requireUser(lang, roles);
  const sep = path.includes("?") ? "&" : "?";
  let extra = "";
  try {
    const r = await fn(user.email);
    if (typeof r === "number" && r > 0) extra = `&promoted=${r}`;
  } catch (e) {
    if (e instanceof SchoolError) redirect(`/${lang}/admin${path}${sep}err=${e.code}`);
    throw e;
  }
  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/admin${o.after ?? path}${o.after ? "?ok=1" : `${sep}ok=1`}${extra}`);
}

export async function cancelEnrolAction(lang: string, courseId: string, id: string) {
  await run(lang, `/courses/${courseId}`, STAFF, (a) => cancelByStaff(id, a));
}
export async function toggleMessageAction(lang: string, id: string, handled: boolean) {
  await run(lang, "/messages", STAFF, (a) => setMessageHandled(id, handled, a));
}

const courseFields = (fd: FormData) => ({
  language: str(fd, "language"), level: str(fd, "level"), titleEn: str(fd, "titleEn"), titleNl: str(fd, "titleNl"), titleFr: str(fd, "titleFr"),
  summaryEn: str(fd, "summaryEn"), summaryNl: str(fd, "summaryNl"), summaryFr: str(fd, "summaryFr"), startDate: str(fd, "startDate"), time: str(fd, "time"), weeks: str(fd, "weeks"),
  durationMin: str(fd, "durationMin"), capacity: str(fd, "capacity"), priceEur: str(fd, "priceEur"), mode: str(fd, "mode"), palette: str(fd, "palette"), teacherId: str(fd, "teacherId") || undefined, published: on(fd, "published"),
});
export async function createCourseAction(lang: string, fd: FormData) {
  const user = await requireUser(lang, ["OWNER"]);
  let id = "";
  try {
    id = (await createCourse(courseFields(fd), user.email)).id;
  } catch (e) {
    if (e instanceof SchoolError) redirect(`/${lang}/admin/courses?err=${e.code}`);
    throw e;
  }
  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/admin/courses/${id}?ok=1`);
}
export async function updateCourseAction(lang: string, id: string, fd: FormData) {
  await run(lang, `/courses/${id}`, ["OWNER"], (a) => updateCourse(id, courseFields(fd), a));
}
export async function deleteCourseAction(lang: string, id: string) {
  await run(lang, `/courses/${id}`, ["OWNER"], (a) => deleteCourse(id, a), { after: "/courses" });
}

const teacherFields = (fd: FormData) => ({ name: str(fd, "name"), bioEn: str(fd, "bioEn"), bioNl: str(fd, "bioNl"), bioFr: str(fd, "bioFr"), languages: fd.getAll("languages").map(String), palette: str(fd, "palette"), active: on(fd, "active") });
export async function createTeacherAction(lang: string, fd: FormData) {
  await run(lang, "/teachers", ["OWNER"], (a) => createTeacher(teacherFields(fd), a));
}
export async function updateTeacherAction(lang: string, id: string, fd: FormData) {
  await run(lang, "/teachers", ["OWNER"], (a) => updateTeacher(id, teacherFields(fd), a));
}
