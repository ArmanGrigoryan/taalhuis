import { afterAll, beforeAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  SchoolError, cancelByStaff, cancelByToken, coursesOfTeacher, createCourse, createMessage, createTeacher, deleteCourse, enrol, getCourse, listCourses, rosterFor, setMessageHandled, stats, submitTest,
  testQuestions, timetable, updateCourse, updateTeacher,
} from "@/lib/school";

// Courses live in 2040 and "now" is fixed in 2039, so the tests never touch the demo courses (which are for the real current time).
const NOW = new Date("2039-12-01T10:00:00Z");
const tag = `t${Date.now() % 100000}`;
const domain = "@school-test.example";
const courseIds: string[] = [];
const teacherIds: string[] = [];
const userIds: string[] = [];
const testLang = "en";
let n = 0;
const code = async (p: Promise<unknown>) => p.then(() => "OK", (e: unknown) => (e instanceof SchoolError ? e.code : String(e)));
const cData = (over: Record<string, unknown> = {}) => ({
  language: "nl", level: "A2", titleEn: `Test course ${tag} ${++n}`, titleNl: "Testcursus", titleFr: "Cours test", summaryEn: "A short test course summary", summaryNl: "Een korte testcursus", summaryFr: "Un court cours test",
  startDate: "2040-03-19", time: "18:30", weeks: 6, durationMin: 90, capacity: 3, priceEur: 240, mode: "ON_SITE", palette: "sea", ...over,
});
async function course(over: Record<string, unknown> = {}) {
  const c = await createCourse(cData(over), "test");
  courseIds.push(c.id);
  return c;
}
const stu = (courseId: string, over: Record<string, unknown> = {}, now = NOW) => enrol(courseId, { name: `Student ${++n}`, email: `s${n}-${tag}${domain}`, ...over }, now);
const status = (id: string) => db.enrolment.findUniqueOrThrow({ where: { id } }).then((e) => e.status);

beforeAll(async () => {
  // a tiny placement test of our own in a language the demo does not use for tests ("en" is seeded, so use a throwaway language code through the DB directly)
  await db.testQuestion.deleteMany({ where: { language: "xx" } });
});
afterAll(async () => {
  await db.enrolment.deleteMany({ where: { email: { endsWith: domain } } });
  await db.course.deleteMany({ where: { id: { in: courseIds } } });
  await db.teacher.deleteMany({ where: { id: { in: teacherIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.message.deleteMany({ where: { email: { endsWith: domain } } });
  await db.testAttempt.deleteMany({ where: { createdAt: NOW } });
  await db.activityLog.deleteMany({ where: { actor: "test" } });
  await db.$disconnect();
});

describe("placement test", () => {
  it("serves the questions without answers and rejects unknown languages", async () => {
    const qs = await testQuestions(testLang);
    expect(qs.length).toBeGreaterThanOrEqual(10);
    expect(qs.every((q) => q.options.length >= 3 && !("correct" in q))).toBe(true);
    expect(await code(testQuestions("de"))).toBe("INVALID");
  });
  it("scores on the server: all right gives C2, all skipped gives A1, a guess on hard questions cannot lift a failed level", async () => {
    const rows = await db.testQuestion.findMany({ where: { language: testLang }, orderBy: { position: "asc" } });
    const perfect = await submitTest(testLang, rows.map((r) => r.correct), NOW);
    expect(perfect.level).toBe("C2");
    expect(perfect.correct).toBe(rows.length);
    expect((await submitTest(testLang, rows.map(() => -1), NOW)).level).toBe("A1");
    // wrong on every A1/A2 question, right on all the rest: still A1
    const guess = rows.map((r) => (r.level === "A1" || r.level === "A2" ? (r.correct + 1) % r.options.length : r.correct));
    expect((await submitTest(testLang, guess, NOW)).level).toBe("A1");
    // right up to B1 and wrong above: B1
    const upToB1 = rows.map((r) => (["A1", "A2", "B1"].includes(r.level) ? r.correct : (r.correct + 1) % r.options.length));
    expect((await submitTest(testLang, upToB1, NOW)).level).toBe("B1");
  });
  it("rejects malformed submissions and recommends published courses of the level and the next one", async () => {
    const rows = await db.testQuestion.findMany({ where: { language: testLang }, orderBy: { position: "asc" } });
    expect(await code(submitTest(testLang, [0, 1], NOW))).toBe("INVALID");
    expect(await code(submitTest(testLang, rows.map(() => 99), NOW))).toBe("INVALID");
    expect(await code(submitTest("de", [], NOW))).toBe("INVALID");
    const c = await course({ language: testLang, level: "B1", startDate: "2040-06-03" });
    const upToA2 = rows.map((r) => (["A1", "A2"].includes(r.level) ? r.correct : (r.correct + 1) % r.options.length));
    const res = await submitTest(testLang, upToA2, NOW);
    expect(res.level).toBe("A2");
    expect(res.courses.some((x) => x.id === c.id)).toBe(true); // the next level (B1) is recommended too
  });
  it("stores every attempt", async () => {
    const before = await db.testAttempt.count({ where: { createdAt: NOW } });
    const rows = await db.testQuestion.findMany({ where: { language: testLang }, orderBy: { position: "asc" } });
    await submitTest(testLang, rows.map((r) => r.correct), NOW);
    expect(await db.testAttempt.count({ where: { createdAt: NOW } })).toBe(before + 1);
  });
});

describe("courses", () => {
  it("creates a course with a slug, cents, start minute and validates the input", async () => {
    const c = await course({ titleEn: `Café ${tag}`, priceEur: 199.5 });
    expect(c.slug).toBe(`cafe-${tag}-a2-2040-03`);
    expect(c.priceCents).toBe(19950);
    expect(c.startMinute).toBe(18 * 60 + 30);
    expect(await code(createCourse(cData({ titleEn: `Café ${tag}` }), "test"))).toBe("SLUG_TAKEN");
    expect(await code(createCourse(cData({ level: "D1" }), "test"))).toBe("INVALID");
    expect(await code(createCourse(cData({ language: "de" }), "test"))).toBe("INVALID");
    expect(await code(createCourse(cData({ startDate: "2040-02-30" }), "test"))).toBe("INVALID");
    expect(await code(createCourse(cData({ time: "25:00" }), "test"))).toBe("INVALID");
    expect(await code(createCourse(cData({ capacity: 0 }), "test"))).toBe("INVALID");
  });
  it("lists courses with filters, hides finished and unpublished ones and builds the timetable", async () => {
    const live = await course({ language: "fr", level: "C1", startDate: "2040-05-06", mode: "ONLINE" });
    await course({ language: "fr", level: "C1", startDate: "2040-05-07", published: false });
    const past = await course({ language: "fr", level: "C1", startDate: "2039-01-07", weeks: 2 });
    const r = await listCourses({ language: "fr", level: "C1", mode: "ONLINE" }, NOW);
    expect(r.rows.map((x) => x.id)).toContain(live.id);
    expect(r.rows.every((x) => x.mode === "ONLINE" && x.level === "C1")).toBe(true);
    const all = await listCourses({ language: "fr", level: "C1" }, NOW);
    expect(all.rows.some((x) => x.id === past.id)).toBe(false); // finished
    expect((await listCourses({ language: "fr", level: "C1", includeFinished: true }, NOW)).rows.some((x) => x.id === past.id)).toBe(true);
    const tt = await timetable(NOW);
    expect(tt.get(7)?.some((x) => x.id === live.id)).toBe(true); // 2040-05-06 is a Sunday (weekday 7)
  });
  it("filters by text in any language", async () => {
    const c = await course({ titleEn: `Zorro ${tag}`, titleNl: "Zorrocursus", startDate: "2040-07-02" });
    expect((await listCourses({ q: `zorro ${tag}` }, NOW)).rows.map((x) => x.id)).toEqual([c.id]);
    expect((await listCourses({ q: "ZORROCURSUS" }, NOW)).rows.some((x) => x.id === c.id)).toBe(true);
    expect((await getCourse(c.slug, NOW))?.id).toBe(c.id);
    expect(await getCourse("nope", NOW)).toBeNull();
  });
});

describe("enrolment and the waiting list", () => {
  it("enrols until the course is full, then waits; the placement level is stored", async () => {
    const c = await course({ capacity: 2 });
    const a = await stu(c.id, { placement: "A2" });
    expect(a.status).toBe("ENROLLED");
    expect(a.placement).toBe("A2");
    await stu(c.id);
    expect((await stu(c.id)).status).toBe("WAITLIST");
    expect(await code(stu(c.id, { placement: "Z9" }))).toBe("INVALID");
  });
  it("10 simultaneous enrolments into 4 seats: exactly 4 enrolled, 6 waiting", async () => {
    const c = await course({ capacity: 4 });
    const rs = await Promise.all(Array.from({ length: 10 }, () => stu(c.id)));
    expect(rs.filter((r) => r.status === "ENROLLED")).toHaveLength(4);
    expect(rs.filter((r) => r.status === "WAITLIST")).toHaveLength(6);
  });
  it("cancelling promotes the waiting list in order; waiting students cannot be jumped", async () => {
    const c = await course({ capacity: 1 });
    const a = await stu(c.id);
    const w1 = await stu(c.id);
    const w2 = await stu(c.id);
    expect(await cancelByToken(a.token, NOW)).toBe(1);
    expect(await status(w1.id)).toBe("ENROLLED");
    expect(await status(w2.id)).toBe("WAITLIST");
    expect(await code(cancelByToken(a.token, NOW))).toBe("BAD_STATE");
    expect(await code(cancelByToken("nope", NOW))).toBe("NOT_FOUND");
    expect(await cancelByToken(w2.token, NOW)).toBe(0); // a waiting student leaving frees nothing
  });
  it("one active enrolment per email, but a cancelled one can be redone", async () => {
    const c = await course({ capacity: 5 });
    const email = `dup-${tag}${domain}`;
    const first = await stu(c.id, { email });
    expect(await code(stu(c.id, { email: email.toUpperCase() }))).toBe("DUPLICATE");
    await cancelByToken(first.token, NOW);
    expect(await code(stu(c.id, { email }))).toBe("OK");
  });
  it("closes when the second lesson starts; staff can still cancel afterwards", async () => {
    const c = await course({ capacity: 5, startDate: "2040-03-19" }); // Mondays 18:30 Brussels
    const e = await stu(c.id);
    const beforeSecond = new Date("2040-03-26T16:29:00Z"); // 18:29 Brussels summer time, one minute before lesson 2
    const secondStart = new Date("2040-03-26T16:30:00Z");
    expect(await code(stu(c.id, {}, beforeSecond))).toBe("OK"); // one lesson in: still possible
    expect(await code(stu(c.id, {}, secondStart))).toBe("CLOSED");
    expect(await code(cancelByToken(e.token, secondStart))).toBe("TOO_LATE");
    await cancelByStaff(e.id, "test", secondStart);
    const hidden = await course({ published: false });
    expect(await code(stu(hidden.id))).toBe("CLOSED");
    expect(await code(stu("nope"))).toBe("NOT_FOUND");
  });
  it("validates input and drops spam", async () => {
    const c = await course();
    expect(await code(stu(c.id, { name: "A" }))).toBe("INVALID");
    expect(await code(stu(c.id, { email: "nope" }))).toBe("INVALID");
    expect(await code(stu(c.id, { website: "http://spam" }))).toBe("SPAM");
  });
  it("the database refuses two active enrolments for one email even when the service is bypassed", async () => {
    const c = await course();
    const email = `bypass-${tag}${domain}`;
    await stu(c.id, { email });
    await db.enrolment.create({ data: { courseId: c.id, name: "X", email: email.toUpperCase(), status: "ENROLLED", token: `tok-${tag}-${n++}` } }).then(
      () => expect.unreachable("duplicate accepted"),
      (err) => expect(String(err.code ?? err.message)).toMatch(/P2002|unique/i),
    );
  });
});

describe("changing a course", () => {
  it("raising the capacity promotes the queue; lowering it below the enrolled students is refused", async () => {
    const c = await course({ capacity: 1 });
    await stu(c.id);
    const w = await stu(c.id);
    expect(await code(updateCourse(c.id, cData({ titleEn: c.titleEn, capacity: 1, startDate: "2040-03-19" }), "test"))).toBe("OK");
    expect(await updateCourse(c.id, cData({ titleEn: c.titleEn, capacity: 3 }), "test")).toBe(1);
    expect(await status(w.id)).toBe("ENROLLED");
    expect(await code(updateCourse(c.id, cData({ titleEn: c.titleEn, capacity: 1 }), "test"))).toBe("CAPACITY_BELOW_ENROLLED");
    expect(await code(updateCourse("nope", cData(), "test"))).toBe("NOT_FOUND");
  });
  it("a course with active enrolments cannot be deleted", async () => {
    const c = await course();
    const e = await stu(c.id);
    expect(await code(deleteCourse(c.id, "test"))).toBe("HAS_ENROLMENTS");
    await cancelByStaff(e.id, "test");
    await deleteCourse(c.id, "test");
    expect(await db.course.findUnique({ where: { id: c.id } })).toBeNull();
  });
});

describe("teachers", () => {
  it("a teacher sees only the roster of their own courses", async () => {
    const user = await db.user.create({ data: { email: `teacher-${tag}${domain}`, name: "Test Teacher", passwordHash: await bcrypt.hash("x", 4), role: "TEACHER" } });
    userIds.push(user.id);
    const t = await createTeacher({ name: `Teacher ${tag}`, bioEn: "Taught for ten years", bioNl: "Tien jaar lesgegeven", bioFr: "Dix ans d'enseignement", languages: ["nl"], palette: "leaf" }, "test");
    teacherIds.push(t.id);
    await db.teacher.update({ where: { id: t.id }, data: { userId: user.id } });
    const mine = await course({ teacherId: t.id });
    const other = await course();
    await stu(mine.id);
    await stu(other.id);
    expect((await coursesOfTeacher(user.id, NOW)).map((c) => c.id)).toEqual([mine.id]);
    expect((await rosterFor(mine.id, { id: user.id, role: "TEACHER" })).roster).toHaveLength(1);
    expect(await code(rosterFor(other.id, { id: user.id, role: "TEACHER" }))).toBe("FORBIDDEN");
    expect((await rosterFor(other.id, { id: "someone", role: "STAFF" })).roster).toHaveLength(1);
    expect(await code(createTeacher({ name: "x" }, "test"))).toBe("INVALID");
    expect(await code(createTeacher({ name: "Valid Name", bioEn: "Taught for ten years", bioNl: "Tien jaar lesgegeven", bioFr: "Dix ans", languages: ["de"], palette: "leaf" }, "test"))).toBe("INVALID");
    await updateTeacher(t.id, { name: `Teacher ${tag}`, bioEn: "Taught for ten years", bioNl: "Tien jaar lesgegeven", bioFr: "Dix ans d'enseignement", languages: ["nl", "en"], palette: "leaf", active: false }, "test");
  });
});

describe("messages and dashboard", () => {
  it("validates, rate limits and marks messages handled", async () => {
    const email = `msg-${tag}${domain}`;
    const m = await createMessage({ name: "Pat", email, topic: "Group lessons", body: "Do you give lessons to a team of eight people?" }, NOW);
    expect(await code(createMessage({ name: "P", email, topic: "x", body: "short" }, NOW))).toBe("INVALID");
    expect(await code(createMessage({ name: "Pat", email, topic: "Topic", body: "A message long enough", website: "x" }, NOW))).toBe("SPAM");
    for (let i = 0; i < 4; i++) await createMessage({ name: "Pat", email, topic: "Topic", body: "Another message long enough" }, NOW);
    expect(await code(createMessage({ name: "Pat", email, topic: "Topic", body: "One message too many" }, NOW))).toBe("TOO_MANY");
    await setMessageHandled(m.id, true, "test");
    expect(await code(setMessageHandled("nope", true, "test"))).toBe("NOT_FOUND");
  });
  it("the dashboard counts enrolments, waiting students and test results by level", async () => {
    const before = await stats(NOW);
    const c = await course({ capacity: 1 });
    await stu(c.id);
    await stu(c.id);
    const after = await stats(NOW);
    expect(after.enrolled).toBe(before.enrolled + 1);
    expect(after.waiting).toBe(before.waiting + 1);
    expect(after.distribution).toHaveLength(6);
    expect(after.attempts).toBeGreaterThanOrEqual(before.attempts);
  });
});
