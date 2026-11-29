// Pure business rules for the language school (no database): CEFR placement, course dates, enrolment capacity and the waiting list,
// validation, Brussels time and pagination. Covered by rules.test.ts.

// ---- Levels and the placement test ----

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];
export const levelIndex = (l: Level) => LEVELS.indexOf(l);
export const nextLevel = (l: Level): Level => LEVELS[Math.min(levelIndex(l) + 1, LEVELS.length - 1)];

export type Answer = { level: Level; correct: boolean };
export const PASS_RATIO = 0.5;

/**
 * The student's level is the highest level reached by passing every level in turn from A1: a level is passed when at least half of its
 * questions were answered correctly. A lucky guess on a hard question therefore cannot lift someone past a level they failed, and a
 * level without questions stops the climb. Below A1 is reported as A1.
 */
export function placementLevel(answers: Answer[]): Level {
  let reached: Level = "A1";
  for (const level of LEVELS) {
    const qs = answers.filter((a) => a.level === level);
    if (qs.length === 0) break;
    if (qs.filter((a) => a.correct).length / qs.length < PASS_RATIO) break;
    reached = level;
  }
  return reached;
}

/** The student's level and the one above it (the natural next course). */
export function recommendLevels(level: Level): Level[] {
  const n = nextLevel(level);
  return n === level ? [level] : [level, n];
}

/** Scores answers (option index per question, -1 = skipped) against the questions in the same order. */
export function scoreAnswers(questions: { level: Level; correct: number; options: number }[], given: number[]): { answers: Answer[]; correct: number } | null {
  if (given.length !== questions.length) return null;
  if (given.some((g, i) => !Number.isInteger(g) || g < -1 || g >= questions[i].options)) return null;
  const answers = questions.map((q, i) => ({ level: q.level, correct: given[i] === q.correct }));
  return { answers, correct: answers.filter((a) => a.correct).length };
}

// ---- Time (Brussels wall time <-> UTC) ----

export const TZ = "Europe/Brussels";
function offsetMs(utcMs: number): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]),
  );
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(utcMs / 1000) * 1000;
}
export function brusselsToUtc(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let utc = guess - offsetMs(guess);
  utc = guess - offsetMs(utc);
  return brusselsInput(new Date(utc)) === value.trim() ? new Date(utc) : null;
}
export function brusselsInput(d: Date): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export const formatMinute = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const parseTime = (s: string): number | null => {
  const m = /^(\d{2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  return h < 24 && mi < 60 ? h * 60 + mi : null;
};
export function parseDay(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === s.trim() ? d : null;
}

// ---- Courses ----

/** 1 = Monday ... 7 = Sunday, of a UTC-midnight calendar day. */
export const weekdayOf = (day: Date) => ((day.getUTCDay() + 6) % 7) + 1;

/** Every lesson as a UTC instant: the same weekday and Brussels clock time each week (stays correct across summer/winter time). */
export function courseDates(startDate: Date, weeks: number, startMinute: number): Date[] {
  return Array.from({ length: weeks }, (_, k) => {
    const d = new Date(startDate.getTime() + k * 7 * 86_400_000).toISOString().slice(0, 10);
    return brusselsToUtc(`${d}T${formatMinute(startMinute)}`)!;
  });
}

export type CourseState = "UPCOMING" | "RUNNING" | "FINISHED";
export function courseState(dates: Date[], durationMin: number, now: Date): CourseState {
  if (now < dates[0]) return "UPCOMING";
  return now >= new Date(dates[dates.length - 1].getTime() + durationMin * 60_000) ? "FINISHED" : "RUNNING";
}
export function nextLesson(dates: Date[], now: Date): { index: number; at: Date } | null {
  const i = dates.findIndex((d) => d > now);
  return i < 0 ? null : { index: i, at: dates[i] };
}

/** Enrolling (and cancelling for free) is possible until the second lesson starts, so a student can still join after one trial lesson. */
export function canEnrol(c: { published: boolean }, dates: Date[], now: Date) {
  const deadline = dates[1] ?? dates[0];
  return c.published && now < deadline;
}

export function decideEnrolment(capacity: number, enrolled: number, waiting: number): "ENROLLED" | "WAITLIST" {
  return waiting === 0 && enrolled < capacity ? "ENROLLED" : "WAITLIST";
}
/** How many waiting students move up (first come, first served) when seats are free. */
export const promoteCount = (capacity: number, enrolled: number, waiting: number) => Math.max(0, Math.min(waiting, capacity - enrolled));
export const seatsLeft = (capacity: number, enrolled: number) => Math.max(0, capacity - enrolled);

// ---- Validation ----

export const LANGS = ["en", "nl", "fr"] as const;
export const validName = (s: string) => s.trim().length >= 2 && s.trim().length <= 80;
export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim()) && s.trim().length <= 120;
export const validMessageBody = (s: string) => s.trim().length >= 10 && s.trim().length <= 1000;
export const validTopic = (s: string) => s.trim().length >= 2 && s.trim().length <= 80;
export const validLevel = (s: string): s is Level => (LEVELS as readonly string[]).includes(s);
export const validLanguage = (s: string) => (LANGS as readonly string[]).includes(s);
export const validSlug = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 60;
export const isSpam = (honeypot: string | null | undefined) => (honeypot ?? "").trim() !== "";
export function slugify(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
}

export function paginate(total: number, page: number, per: number) {
  const pages = Math.max(1, Math.ceil(total / per));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { page: p, pages, skip: (p - 1) * per, take: per };
}
