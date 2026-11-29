import { describe, expect, it } from "vitest";
import {
  brusselsInput, brusselsToUtc, canEnrol, courseDates, courseState, decideEnrolment, formatMinute, isSpam, nextLesson, nextLevel, paginate, parseDay, parseTime, placementLevel, promoteCount,
  recommendLevels, scoreAnswers, seatsLeft, slugify, validEmail, validLevel, weekdayOf, type Answer, type Level,
} from "./rules";

const qs = (level: Level, ok: number, bad: number): Answer[] => [...Array(ok).fill({ level, correct: true }), ...Array(bad).fill({ level, correct: false })];

describe("placement level", () => {
  it("climbs while at least half of each level is correct", () => {
    const all = [...qs("A1", 2, 0), ...qs("A2", 2, 0), ...qs("B1", 1, 1), ...qs("B2", 0, 2), ...qs("C1", 2, 0), ...qs("C2", 2, 0)];
    expect(placementLevel(all)).toBe("B1"); // B2 failed: the correct C1/C2 answers are ignored (guessing)
  });
  it("is C2 only when every level is passed", () => {
    expect(placementLevel(["A1", "A2", "B1", "B2", "C1", "C2"].flatMap((l) => qs(l as Level, 2, 0)))).toBe("C2");
  });
  it("reports A1 for a failed A1, for no answers, and stops at a level without questions", () => {
    expect(placementLevel(qs("A1", 0, 2))).toBe("A1");
    expect(placementLevel([])).toBe("A1");
    expect(placementLevel([...qs("A1", 2, 0), ...qs("B1", 2, 0)])).toBe("A1"); // no A2 questions: cannot skip ahead
  });
  it("passes a level at exactly half correct", () => {
    expect(placementLevel([...qs("A1", 1, 1), ...qs("A2", 1, 1)])).toBe("A2");
    expect(placementLevel([...qs("A1", 1, 2)])).toBe("A1");
  });
  it("recommends the level and the next one", () => {
    expect(recommendLevels("B1")).toEqual(["B1", "B2"]);
    expect(recommendLevels("C2")).toEqual(["C2"]);
    expect(nextLevel("A1")).toBe("A2");
    expect(nextLevel("C2")).toBe("C2");
    expect(validLevel("B2")).toBe(true);
    expect(validLevel("D1")).toBe(false);
  });
  it("scores answers and rejects malformed submissions", () => {
    const questions = [{ level: "A1" as Level, correct: 1, options: 3 }, { level: "A2" as Level, correct: 0, options: 4 }];
    expect(scoreAnswers(questions, [1, 2])).toEqual({ answers: [{ level: "A1", correct: true }, { level: "A2", correct: false }], correct: 1 });
    expect(scoreAnswers(questions, [1, -1])?.correct).toBe(1); // skipped counts as wrong
    expect(scoreAnswers(questions, [1])).toBeNull(); // wrong length
    expect(scoreAnswers(questions, [3, 0])).toBeNull(); // option out of range
    expect(scoreAnswers(questions, [0.5, 0])).toBeNull();
    expect(scoreAnswers(questions, [1, -2])).toBeNull();
  });
});

describe("course dates", () => {
  const start = parseDay("2040-03-19")!; // a Monday, a week before the clocks go forward
  it("knows the weekday", () => {
    expect(weekdayOf(start)).toBe(1);
    expect(weekdayOf(parseDay("2040-03-25")!)).toBe(7);
  });
  it("keeps the Brussels clock time across the winter/summer change", () => {
    const d = courseDates(start, 3, 18 * 60 + 30); // Mondays 18:30
    expect(d.map((x) => brusselsInput(x))).toEqual(["2040-03-19T18:30", "2040-03-26T18:30", "2040-04-02T18:30"]);
    expect(d[0].toISOString()).toBe("2040-03-19T17:30:00.000Z");
    expect(d[1].toISOString()).toBe("2040-03-26T16:30:00.000Z"); // summer time started on 25 March
  });
  it("tells upcoming, running and finished courses", () => {
    const d = courseDates(start, 2, 600);
    expect(courseState(d, 90, new Date("2040-03-01T00:00:00Z"))).toBe("UPCOMING");
    expect(courseState(d, 90, d[0])).toBe("RUNNING");
    expect(courseState(d, 90, new Date(d[1].getTime() + 89 * 60_000))).toBe("RUNNING");
    expect(courseState(d, 90, new Date(d[1].getTime() + 90 * 60_000))).toBe("FINISHED");
  });
  it("finds the next lesson", () => {
    const d = courseDates(start, 3, 600);
    expect(nextLesson(d, new Date("2040-03-01T00:00:00Z"))).toEqual({ index: 0, at: d[0] });
    expect(nextLesson(d, d[0])?.index).toBe(1);
    expect(nextLesson(d, new Date("2041-01-01T00:00:00Z"))).toBeNull();
  });
  it("allows enrolling until the second lesson starts", () => {
    const d = courseDates(start, 4, 600);
    expect(canEnrol({ published: true }, d, new Date(d[1].getTime() - 1))).toBe(true);
    expect(canEnrol({ published: true }, d, d[1])).toBe(false);
    expect(canEnrol({ published: false }, d, d[0])).toBe(false);
    expect(canEnrol({ published: true }, courseDates(start, 1, 600), new Date(d[0].getTime() - 1))).toBe(true); // one-lesson course: until it starts
  });
  it("formats and parses times", () => {
    expect(formatMinute(0)).toBe("00:00");
    expect(formatMinute(18 * 60 + 5)).toBe("18:05");
    expect(parseTime("18:30")).toBe(1110);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("9:30")).toBeNull();
    expect(brusselsToUtc("2040-03-25T02:30")).toBeNull();
  });
});

describe("enrolment capacity", () => {
  it("enrols while seats are free and nobody waits; promotions are first come first served", () => {
    expect(decideEnrolment(10, 9, 0)).toBe("ENROLLED");
    expect(decideEnrolment(10, 10, 0)).toBe("WAITLIST");
    expect(decideEnrolment(10, 9, 1)).toBe("WAITLIST"); // someone is queued: no jumping ahead
    expect(promoteCount(10, 8, 5)).toBe(2);
    expect(promoteCount(10, 10, 5)).toBe(0);
    expect(promoteCount(10, 3, 2)).toBe(2);
    expect(seatsLeft(10, 12)).toBe(0);
  });
});

describe("validation", () => {
  it("validates emails, spam, slugs and pages", () => {
    expect(validEmail("a@b.co")).toBe(true);
    expect(validEmail("a@b")).toBe(false);
    expect(isSpam("x")).toBe(true);
    expect(slugify("Français pour le travail — B1")).toBe("francais-pour-le-travail-b1");
    expect(paginate(25, 99, 9).page).toBe(3);
    expect(paginate(0, 1, 9).pages).toBe(1);
  });
});
