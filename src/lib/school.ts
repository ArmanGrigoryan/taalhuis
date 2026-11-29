import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import {
  LEVELS, canEnrol, courseDates, courseState, decideEnrolment, isSpam, nextLesson, paginate, parseDay, parseTime, placementLevel, promoteCount, recommendLevels, scoreAnswers, slugify, validEmail,
  validLanguage, validLevel, validMessageBody, validName, validSlug, validTopic, weekdayOf, type Level,
} from "@/lib/rules";

export class SchoolError extends Error {
  constructor(public code: "INVALID" | "NOT_FOUND" | "CLOSED" | "DUPLICATE" | "SPAM" | "TOO_MANY" | "TOO_LATE" | "BAD_STATE" | "SLUG_TAKEN" | "CAPACITY_BELOW_ENROLLED" | "HAS_ENROLMENTS" | "FORBIDDEN", public detail?: string) {
    super(code);
  }
}

type Tx = Prisma.TransactionClient;
const inTx = <T>(fn: (tx: Tx) => Promise<T>) => db.$transaction(fn, { maxWait: 15_000, timeout: 30_000 });
const log = (tx: Tx | typeof db, actor: string, action: string, entity: string, entityId?: string, detail?: string) => tx.activityLog.create({ data: { actor, action, entity, entityId, detail } });
const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const lock = (tx: Tx, key: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

type CourseRow = Prisma.CourseGetPayload<{ include: { teacher: true } }>;
const datesOf = (c: { startDate: Date; weeks: number; startMinute: number }) => courseDates(c.startDate, c.weeks, c.startMinute);
export type CourseView = CourseRow & { dates: Date[]; enrolled: number; waiting: number; state: ReturnType<typeof courseState>; next: { index: number; at: Date } | null };

async function counts(ids: string[]) {
  const g = await db.enrolment.groupBy({ by: ["courseId", "status"], where: { courseId: { in: ids }, status: { in: ["ENROLLED", "WAITLIST"] } }, _count: true });
  const enrolled = new Map<string, number>();
  const waiting = new Map<string, number>();
  for (const x of g) (x.status === "ENROLLED" ? enrolled : waiting).set(x.courseId, x._count);
  return { enrolled, waiting };
}
async function view(rows: CourseRow[], now: Date): Promise<CourseView[]> {
  const c = await counts(rows.map((r) => r.id));
  return rows.map((r) => {
    const dates = datesOf(r);
    return { ...r, dates, enrolled: c.enrolled.get(r.id) ?? 0, waiting: c.waiting.get(r.id) ?? 0, state: courseState(dates, r.durationMin, now), next: nextLesson(dates, now) };
  });
}

// ---- Public catalogue ----

export const COURSE_PAGE = 9;
export type CourseFilters = { language?: string; level?: string; mode?: string; q?: string; page?: number; includeFinished?: boolean };

export async function listCourses(f: CourseFilters, now = new Date()) {
  const q = (f.q ?? "").trim();
  const where: Prisma.CourseWhereInput = {
    published: true,
    ...(f.language && validLanguage(f.language) ? { language: f.language } : {}),
    ...(f.level && validLevel(f.level) ? { level: f.level } : {}),
    ...(f.mode === "ONLINE" || f.mode === "ON_SITE" ? { mode: f.mode } : {}),
    ...(q ? { OR: ["titleEn", "titleNl", "titleFr", "summaryEn", "summaryNl", "summaryFr"].map((k) => ({ [k]: { contains: q, mode: "insensitive" as const } })) } : {}),
  };
  const rows = await view(await db.course.findMany({ where, include: { teacher: true }, orderBy: [{ startDate: "asc" }, { startMinute: "asc" }] }), now);
  const visible = f.includeFinished ? rows : rows.filter((r) => r.state !== "FINISHED");
  const pg = paginate(visible.length, f.page ?? 1, COURSE_PAGE);
  return { rows: visible.slice(pg.skip, pg.skip + pg.take), total: visible.length, ...pg };
}

export async function getCourse(slug: string, now = new Date()) {
  const c = await db.course.findFirst({ where: { slug, published: true }, include: { teacher: true } });
  return c ? (await view([c], now))[0] : null;
}

/** The weekly timetable: running and upcoming published courses grouped by weekday (1 = Monday), earliest first. */
export async function timetable(now = new Date()) {
  const rows = (await view(await db.course.findMany({ where: { published: true }, include: { teacher: true } }), now)).filter((r) => r.state !== "FINISHED");
  const byDay = new Map<number, CourseView[]>();
  for (const r of rows) byDay.set(weekdayOf(r.startDate), [...(byDay.get(weekdayOf(r.startDate)) ?? []), r]);
  for (const list of byDay.values()) list.sort((a, b) => a.startMinute - b.startMinute);
  return byDay;
}

export const publicTeachers = () => db.teacher.findMany({ where: { active: true }, orderBy: { name: "asc" } });

// ---- Placement test ----

/** The questions without their answers, in order. */
export async function testQuestions(language: string) {
  if (!validLanguage(language)) throw new SchoolError("INVALID");
  const qs = await db.testQuestion.findMany({ where: { language }, orderBy: { position: "asc" } });
  return qs.map((q) => ({ id: q.id, position: q.position, level: q.level as Level, prompt: q.prompt, options: q.options }));
}

/** Scores a submission on the server (the browser never sees the right answers), stores the attempt and returns the level with recommended courses. */
export async function submitTest(language: string, given: number[], now = new Date()) {
  if (!validLanguage(language)) throw new SchoolError("INVALID");
  const qs = await db.testQuestion.findMany({ where: { language }, orderBy: { position: "asc" } });
  if (qs.length === 0) throw new SchoolError("NOT_FOUND");
  const scored = scoreAnswers(qs.map((q) => ({ level: q.level as Level, correct: q.correct, options: q.options.length })), given);
  if (!scored) throw new SchoolError("INVALID");
  const level = placementLevel(scored.answers);
  const attempt = await db.testAttempt.create({ data: { language, correct: scored.correct, total: qs.length, level, createdAt: now } });
  const rec = recommendLevels(level);
  const courses = (await listCourses({ language, page: 1 }, now)).rows.filter((c) => rec.includes(c.level as Level));
  return { attemptId: attempt.id, level, correct: scored.correct, total: qs.length, courses };
}

// ---- Enrolment ----

export const enrolInput = z.object({ name: z.string().trim(), email: z.string().trim(), placement: z.string().optional(), locale: z.enum(["en", "nl", "fr"]).default("en"), website: z.string().optional() });

async function enrolledCount(tx: Tx | typeof db, courseId: string) {
  return tx.enrolment.count({ where: { courseId, status: "ENROLLED" } });
}
/** Moves waiting students up while seats are free (first come, first served). Must run inside the course's lock. */
async function promote(tx: Tx, courseId: string, capacity: number) {
  const [enrolled, queue] = await Promise.all([enrolledCount(tx, courseId), tx.enrolment.findMany({ where: { courseId, status: "WAITLIST" }, orderBy: [{ createdAt: "asc" }, { enrolNo: "asc" }], select: { id: true } })]);
  const ids = queue.slice(0, promoteCount(capacity, enrolled, queue.length)).map((x) => x.id);
  if (ids.length) await tx.enrolment.updateMany({ where: { id: { in: ids }, status: "WAITLIST" }, data: { status: "ENROLLED" } });
  return ids.length;
}

/** Enrols in a course under a per-course lock: ENROLLED while seats are free and nobody waits, otherwise the waiting list. One active enrolment per email and course. */
export async function enrol(courseId: string, raw: unknown, now = new Date()) {
  const p = enrolInput.safeParse(raw);
  if (!p.success) throw new SchoolError("INVALID");
  const i = p.data;
  if (isSpam(i.website)) throw new SchoolError("SPAM");
  if (!validName(i.name) || !validEmail(i.email) || (i.placement && !validLevel(i.placement))) throw new SchoolError("INVALID");
  const email = i.email.toLowerCase();
  if ((await db.enrolment.count({ where: { email, createdAt: { gte: new Date(now.getTime() - 3_600_000) } } })) >= 10) throw new SchoolError("TOO_MANY");
  try {
    return await inTx(async (tx) => {
      await lock(tx, `course:${courseId}`);
      const c = await tx.course.findUnique({ where: { id: courseId } });
      if (!c) throw new SchoolError("NOT_FOUND");
      if (!canEnrol(c, datesOf(c), now)) throw new SchoolError("CLOSED");
      const [enrolled, waiting] = await Promise.all([enrolledCount(tx, courseId), tx.enrolment.count({ where: { courseId, status: "WAITLIST" } })]);
      const status = decideEnrolment(c.capacity, enrolled, waiting);
      const e = await tx.enrolment.create({ data: { courseId, name: i.name, email, status, placement: (i.placement as Level | undefined) ?? null, token: randomBytes(18).toString("base64url"), locale: i.locale, createdAt: now } });
      await log(tx, "visitor", `enrolment.${status.toLowerCase()}`, "Enrolment", e.id, `#${e.enrolNo} ${c.slug}`);
      return e;
    });
  } catch (e) {
    if (isUnique(e)) throw new SchoolError("DUPLICATE");
    throw e;
  }
}

export const getEnrolment = (token: string) => db.enrolment.findUnique({ where: { token }, include: { course: { include: { teacher: true } } } });

async function cancelCore(where: { token: string } | { id: string }, actor: string, now: Date, deadline: boolean) {
  const e = await db.enrolment.findUnique({ where, include: { course: true } });
  if (!e) throw new SchoolError("NOT_FOUND");
  return inTx(async (tx) => {
    await lock(tx, `course:${e.courseId}`);
    const cur = await tx.enrolment.findUnique({ where: { id: e.id } });
    if (!cur || cur.status === "CANCELLED") throw new SchoolError("BAD_STATE");
    if (deadline && !canEnrol({ published: true }, datesOf(e.course), now)) throw new SchoolError("TOO_LATE");
    await tx.enrolment.update({ where: { id: e.id }, data: { status: "CANCELLED" } });
    const promoted = cur.status === "ENROLLED" ? await promote(tx, e.courseId, e.course.capacity) : 0;
    await log(tx, actor, "enrolment.cancelled", "Enrolment", e.id, `#${e.enrolNo} promoted ${promoted}`);
    return promoted;
  });
}
export const cancelByToken = (token: string, now = new Date()) => cancelCore({ token }, "visitor", now, true);
export const cancelByStaff = (id: string, actor: string, now = new Date()) => cancelCore({ id }, actor, now, false);

// ---- Staff and teachers ----

/** A teacher sees only the courses they teach (staff see all). */
export async function rosterFor(courseId: string, user: { id: string; role: string }) {
  const c = await db.course.findUnique({ where: { id: courseId }, include: { teacher: true } });
  if (!c) throw new SchoolError("NOT_FOUND");
  if (user.role === "TEACHER" && c.teacher?.userId !== user.id) throw new SchoolError("FORBIDDEN");
  const roster = await db.enrolment.findMany({ where: { courseId, status: { not: "CANCELLED" } }, orderBy: [{ status: "asc" }, { createdAt: "asc" }] });
  return { course: c, roster };
}

export async function coursesOfTeacher(userId: string, now = new Date()) {
  const rows = await db.course.findMany({ where: { teacher: { userId } }, include: { teacher: true }, orderBy: { startDate: "asc" } });
  return view(rows, now);
}

export const courseInput = z.object({
  language: z.string(), level: z.string(), titleEn: text(2, 90), titleNl: text(2, 90), titleFr: text(2, 90), summaryEn: text(10, 220), summaryNl: text(10, 220), summaryFr: text(10, 220),
  startDate: z.string(), time: z.string(), weeks: z.coerce.number().int().min(1).max(52), durationMin: z.coerce.number().int().min(30).max(300), capacity: z.coerce.number().int().min(1).max(60),
  priceEur: z.coerce.number().min(0).max(5000), mode: z.enum(["ONLINE", "ON_SITE"]), palette: z.enum(["sea", "sun", "rose", "leaf", "ink"]), teacherId: z.string().optional(), published: z.boolean().default(true),
});
function courseData(raw: unknown) {
  const p = courseInput.safeParse(raw);
  if (!p.success) throw new SchoolError("INVALID");
  const { startDate, time, priceEur, teacherId, ...rest } = p.data;
  const day = parseDay(startDate);
  const minute = parseTime(time);
  if (!day || minute === null || !validLanguage(rest.language) || !validLevel(rest.level)) throw new SchoolError("INVALID");
  return { ...rest, level: rest.level as Level, startDate: day, startMinute: minute, priceCents: Math.round(priceEur * 100), teacherId: teacherId || null };
}
export async function createCourse(raw: unknown, actor: string) {
  const data = courseData(raw);
  const slug = slugify(`${data.titleEn} ${data.level} ${data.startDate.toISOString().slice(0, 7)}`);
  if (!validSlug(slug)) throw new SchoolError("INVALID");
  if (await db.course.findUnique({ where: { slug } })) throw new SchoolError("SLUG_TAKEN", slug);
  return inTx(async (tx) => {
    const c = await tx.course.create({ data: { ...data, slug } });
    await log(tx, actor, "course.created", "Course", c.id, slug);
    return c;
  });
}
/** Raising the capacity moves waiting students up; lowering it below the enrolled students is refused. */
export async function updateCourse(id: string, raw: unknown, actor: string) {
  const data = courseData(raw);
  return inTx(async (tx) => {
    await lock(tx, `course:${id}`);
    const cur = await tx.course.findUnique({ where: { id } });
    if (!cur) throw new SchoolError("NOT_FOUND");
    if (data.capacity < (await enrolledCount(tx, id))) throw new SchoolError("CAPACITY_BELOW_ENROLLED");
    await tx.course.update({ where: { id }, data });
    const promoted = data.capacity > cur.capacity ? await promote(tx, id, data.capacity) : 0;
    await log(tx, actor, "course.updated", "Course", id, `promoted ${promoted}`);
    return promoted;
  });
}
export async function deleteCourse(id: string, actor: string) {
  const c = await db.course.findUnique({ where: { id } });
  if (!c) throw new SchoolError("NOT_FOUND");
  if ((await db.enrolment.count({ where: { courseId: id, status: { in: ["ENROLLED", "WAITLIST"] } } })) > 0) throw new SchoolError("HAS_ENROLMENTS");
  await db.$transaction([db.course.delete({ where: { id } }), db.activityLog.create({ data: { actor, action: "course.deleted", entity: "Course", entityId: id, detail: c.slug } })]);
}

export const teacherInput = z.object({ name: text(2, 60), bioEn: text(10, 400), bioNl: text(10, 400), bioFr: text(10, 400), languages: z.array(z.string()), palette: z.enum(["sea", "sun", "rose", "leaf", "ink"]), active: z.boolean().default(true) });
const okLangs = (l: string[]) => l.length >= 1 && new Set(l).size === l.length && l.every(validLanguage);
export async function createTeacher(raw: unknown, actor: string) {
  const p = teacherInput.safeParse(raw);
  if (!p.success || !okLangs(p.data.languages)) throw new SchoolError("INVALID");
  const t = await db.teacher.create({ data: p.data });
  await log(db, actor, "teacher.created", "Teacher", t.id, p.data.name);
  return t;
}
export async function updateTeacher(id: string, raw: unknown, actor: string) {
  const p = teacherInput.safeParse(raw);
  if (!p.success || !okLangs(p.data.languages)) throw new SchoolError("INVALID");
  if (!(await db.teacher.findUnique({ where: { id } }))) throw new SchoolError("NOT_FOUND");
  await db.$transaction([db.teacher.update({ where: { id }, data: p.data }), db.activityLog.create({ data: { actor, action: "teacher.updated", entity: "Teacher", entityId: id } })]);
}

export const messageInput = z.object({ name: z.string().trim(), email: z.string().trim(), topic: z.string().trim(), body: z.string().trim(), locale: z.enum(["en", "nl", "fr"]).default("en"), website: z.string().optional() });
export async function createMessage(raw: unknown, now = new Date()) {
  const p = messageInput.safeParse(raw);
  if (!p.success) throw new SchoolError("INVALID");
  const i = p.data;
  if (isSpam(i.website)) throw new SchoolError("SPAM");
  if (!validName(i.name) || !validEmail(i.email) || !validTopic(i.topic) || !validMessageBody(i.body)) throw new SchoolError("INVALID");
  if ((await db.message.count({ where: { email: i.email.toLowerCase(), createdAt: { gte: new Date(now.getTime() - 86_400_000) } } })) >= 5) throw new SchoolError("TOO_MANY");
  const m = await db.message.create({ data: { name: i.name, email: i.email.toLowerCase(), topic: i.topic, body: i.body, locale: i.locale, createdAt: now } });
  await log(db, "visitor", "message.created", "Message", m.id, `#${m.messageNo}`);
  return m;
}
export async function setMessageHandled(id: string, handled: boolean, actor: string) {
  if (!(await db.message.findUnique({ where: { id } }))) throw new SchoolError("NOT_FOUND");
  await db.$transaction([db.message.update({ where: { id }, data: { handled } }), db.activityLog.create({ data: { actor, action: handled ? "message.handled" : "message.reopened", entity: "Message", entityId: id } })]);
}

export async function stats(now = new Date()) {
  const [courses, attempts, byStatus, messages] = await Promise.all([
    db.course.findMany({ where: { published: true }, include: { teacher: true } }),
    db.testAttempt.groupBy({ by: ["level"], _count: true }),
    db.enrolment.groupBy({ by: ["status"], _count: true }),
    db.message.count({ where: { handled: false } }),
  ]);
  const v = (await view(courses, now)).filter((c) => c.state !== "FINISHED").sort((a, b) => a.startDate.getTime() - b.startDate.getTime()).slice(0, 8);
  const s = Object.fromEntries(byStatus.map((x) => [x.status, x._count])) as Partial<Record<"ENROLLED" | "WAITLIST" | "CANCELLED", number>>;
  const dist = Object.fromEntries(attempts.map((a) => [a.level, a._count])) as Partial<Record<Level, number>>;
  return { courses: v, enrolled: s.ENROLLED ?? 0, waiting: s.WAITLIST ?? 0, cancelled: s.CANCELLED ?? 0, attempts: attempts.reduce((a, x) => a + x._count, 0), distribution: LEVELS.map((l) => ({ level: l, n: dist[l] ?? 0 })), openMessages: messages };
}
