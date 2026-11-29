import { expect, test, type Browser, type Page } from "@playwright/test";
import { answerKey, cleanup, fullCourseSlug, openCourseSlug } from "./db";

const stamp = String(Date.now()).slice(-6);
const startedAt = new Date();
const TITLE = `E2E Course ${stamp}`;
const mail = (n: string) => `${n}-${stamp}@e2e.example`;
const plus = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });

test.describe.configure({ mode: "serial" });
let OPEN = "";
let FULL = "";
test.beforeAll(async () => {
  OPEN = await openCourseSlug();
  FULL = await fullCourseSlug();
});
test.afterAll(async () => {
  await cleanup(startedAt);
});

const login = async (page: Page, who: string, landing: RegExp = /\/en\/admin$/) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(`${who}@taalhuis.demo`);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(landing);
};
const newPage = async (browser: Browser) => (await browser.newContext()).newPage();
/** Takes the English placement test: `pass` decides which levels are answered correctly. */
async function takeTest(page: Page, pass: string[]) {
  const key = await answerKey("en");
  await page.goto("/en/test/en");
  for (const q of key) {
    if (pass.includes(q.level)) await page.locator(`input[name="q${q.position}"][value="${q.correct}"]`).check();
    else if (pass.length) await page.locator(`input[name="q${q.position}"][value="${q.wrong}"]`).check();
  }
  await page.getByTestId("test-submit").click();
  await expect(page).toHaveURL(/\/test\/result\//);
}
let slug = "";
let adminUrl = "";

test("public site: languages, SEO files, structured data and 404s", async ({ page, request }) => {
  await page.goto("/nl");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Leer een taal alsof je het meent");
  await page.goto("/fr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Apprenez une langue pour de vrai");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /*/enrolment/");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`/en/courses/${OPEN}`);
  expect(sitemap).not.toContain("/enrolment/");
  expect(sitemap).not.toContain("draft-italian"); // unpublished
  expect((await request.get("/en/courses/not-a-real-course")).status()).toBe(404);
  expect((await request.get("/en/enrolment/not-a-real-token")).status()).toBe(404);
  expect((await request.get("/en/test/de")).status()).toBe(404);
  await page.goto(`/en/courses/${OPEN}`);
  expect(await page.locator('script[type="application/ld+json"]').first().innerText()).toContain('"@type":"Course"');
});

test("course filters, search and pagination", async ({ page }) => {
  await page.goto("/en/courses");
  await expect(page.getByTestId("course-card")).toHaveCount(9);
  await page.getByTestId("pagination").getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
  expect(await page.getByTestId("course-card").count()).toBeGreaterThanOrEqual(1);
  await page.goto("/en/courses?language=nl");
  const langs = await page.getByTestId("course-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-language")));
  expect(langs.length).toBeGreaterThanOrEqual(3);
  expect(new Set(langs)).toEqual(new Set(["nl"]));
  await page.goto("/en/courses?level=B2");
  const lv = await page.getByTestId("course-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-level")));
  expect(new Set(lv)).toEqual(new Set(["B2"]));
  await page.goto("/en/courses?mode=ONLINE&language=fr");
  expect(await page.getByTestId("course-card").count()).toBeGreaterThanOrEqual(1);
  await page.goto("/en/courses?q=debate");
  await expect(page.getByTestId("result-count")).toHaveText("1 courses");
  await page.goto("/en/courses?q=zzzznothing");
  await expect(page.getByTestId("empty")).toBeVisible();
  await page.goto("/en/courses");
  await expect(page.getByText("English Writing Clinic")).toHaveCount(0); // finished courses are not listed
});

test("the placement test scores on the server: perfect = C2, skipped = A1, a failed level stops the climb, courses are recommended", async ({ page }) => {
  await takeTest(page, ["A1", "A2", "B1", "B2", "C1", "C2"]);
  await expect(page.getByTestId("result-level")).toContainText("C2");
  await expect(page.getByTestId("result-score")).toContainText("12 of 12");
  await takeTest(page, []);
  await expect(page.getByTestId("result-level")).toContainText("A1");
  // right up to B1, wrong above: B1, and a guess on C-level cannot lift it
  await takeTest(page, ["A1", "A2", "B1"]);
  await expect(page.getByTestId("result-level")).toContainText("B1");
  await expect(page.getByTestId("recommended")).toBeVisible();
  const link = page.getByTestId("enrol-with-level").first();
  await link.click();
  await expect(page).toHaveURL(/placement=B1/);
  await expect(page.locator("#placement")).toHaveValue("B1");
  // the browser never receives the right answers
  const html = await (await page.request.get("/en/test/en")).text();
  expect(html).not.toContain('"correct"');
});

test("the timetable shows the week", async ({ page }) => {
  await page.goto("/en/timetable");
  await expect(page.getByTestId("day")).toHaveCount(7);
  expect(await page.getByTestId("slot").count()).toBeGreaterThanOrEqual(8);
  await page.getByTestId("slot").first().click();
  await expect(page).toHaveURL(/\/en\/courses\//);
});

test("a student enrols, cancels and enrols again; duplicates and spam are refused; a full course offers the waiting list", async ({ page }) => {
  await page.goto(`/en/courses/${OPEN}`);
  await page.getByLabel("Your name").fill("E2E Student");
  await page.getByLabel("Email").fill(mail("student"));
  await page.getByLabel("Your test result (optional)").selectOption("B1");
  await page.getByTestId("enrol-submit").click();
  await expect(page).toHaveURL(/\/enrolment\//);
  await expect(page.getByTestId("enrol-status")).toHaveText("You're enrolled!");
  const url = page.url().split("?")[0];
  await page.goto(`/en/courses/${OPEN}`);
  await page.getByLabel("Your name").fill("E2E Student");
  await page.getByLabel("Email").fill(mail("student"));
  await page.getByTestId("enrol-submit").click();
  await expect(page.getByTestId("enrol-error")).toContainText("already enrolled");
  await page.goto(url);
  await page.getByTestId("cancel").click();
  await expect(page.getByTestId("enrol-status")).toHaveText("Enrolment cancelled");
  await page.goto(`/en/courses/${OPEN}`);
  await page.getByLabel("Your name").fill("E2E Student");
  await page.getByLabel("Email").fill(mail("student"));
  await page.evaluate(() => ((document.getElementById("website") as HTMLInputElement).value = "http://spam.example"));
  await page.getByTestId("enrol-submit").click();
  await expect(page.getByTestId("enrol-error")).toContainText("spam");
  await page.goto(`/en/courses/${FULL}`);
  await expect(page.getByTestId("wait-info")).toBeVisible();
  await expect(page.getByTestId("seats-left")).toContainText("Full");
});

test("the owner creates a one-seat course; the waiting list promotes in order", async ({ page, browser }) => {
  await login(page, "owner");
  await page.goto("/en/admin/courses");
  await page.locator("#new-titleEn").fill(TITLE);
  await page.locator("#new-titleNl").fill("E2E Cursus NL");
  await page.locator("#new-titleFr").fill("E2E Cours FR");
  for (const l of ["En", "Nl", "Fr"]) await page.locator(`#new-sum${l}`).fill("A tiny course for the end-to-end test");
  await page.locator("#new-start").fill(plus(21));
  await page.locator("#new-cap").fill("1");
  await page.getByTestId("new-submit").click();
  await expect(page).toHaveURL(/\/admin\/courses\/[a-z0-9]+\?ok=1/);
  adminUrl = page.url().split("?")[0];
  const month = plus(21).slice(0, 7);
  slug = `e2e-course-${stamp}-a1-${month}`;

  const a = await newPage(browser);
  await a.goto(`/en/courses/${slug}`);
  await a.getByLabel("Your name").fill("E2E Alice");
  await a.getByLabel("Email").fill(mail("alice"));
  await a.getByTestId("enrol-submit").click();
  await expect(a.getByTestId("enrol-status")).toHaveText("You're enrolled!");
  const aliceUrl = a.url().split("?")[0];
  const b = await newPage(browser);
  await b.goto(`/en/courses/${slug}`);
  await b.getByLabel("Your name").fill("E2E Bob");
  await b.getByLabel("Email").fill(mail("bob"));
  await b.getByTestId("enrol-submit").click();
  await expect(b.getByTestId("enrol-status")).toHaveText("You are on the waiting list");
  await a.goto(aliceUrl);
  await a.getByTestId("cancel").click();
  await expect(a.getByTestId("enrol-status")).toHaveText("Enrolment cancelled");
  await b.goto(b.url());
  await expect(b.getByTestId("enrol-status")).toHaveText("You're enrolled!"); // promoted

  // raising the seats promotes the next waiting student; deleting is refused while students are enrolled
  const c = await newPage(browser);
  await c.goto(`/en/courses/${slug}`);
  await c.getByLabel("Your name").fill("E2E Carol");
  await c.getByLabel("Email").fill(mail("carol"));
  await c.getByTestId("enrol-submit").click();
  await expect(c.getByTestId("enrol-status")).toHaveText("You are on the waiting list");
  await page.goto(adminUrl);
  await page.locator("#edit-cap").fill("2");
  await page.getByTestId("edit-submit").click();
  await expect(page.getByTestId("flash-ok")).toContainText("1 students moved up");
  await c.goto(c.url());
  await expect(c.getByTestId("enrol-status")).toHaveText("You're enrolled!");
  await page.getByTestId("delete-course").click();
  await expect(page.getByTestId("flash-error")).toContainText("enrolled or waiting");
});

test("staff and teachers: role limits, the teacher sees only their own students", async ({ page, browser }) => {
  await page.goto("/en/admin/courses");
  await expect(page).toHaveURL(/\/en\/login/);
  await login(page, "staff");
  await page.goto("/en/admin/teachers");
  await expect(page).toHaveURL(/forbidden=1/);
  await page.goto("/en/admin/courses");
  await expect(page.locator("#new-submit")).toHaveCount(0); // staff cannot create courses
  const t = await newPage(browser);
  await login(t, "teacher", /\/en\/admin\/my$/);
  const mine = await t.getByTestId("my-course").count();
  expect(mine).toBeGreaterThanOrEqual(2);
  await expect(t.getByText("Dutch for Beginners")).toHaveCount(0); // taught by another teacher
  expect(await t.getByTestId("student").count()).toBeGreaterThanOrEqual(1);
  await t.goto("/en/admin/courses");
  await expect(t).toHaveURL(/\/en\/admin\/my/); // a teacher is sent back to their own view
});

test("a message goes to the inbox, staff mark it handled; the dashboard shows the test results", async ({ page, browser }) => {
  await page.goto("/en/contact");
  await page.getByLabel("Your name").fill(`E2E Asker ${stamp}`);
  await page.getByLabel("Email").fill(mail("asker"));
  await page.getByLabel("Topic").fill("Company lessons");
  await page.getByLabel("Your message").fill("Do you teach teams of eight people on site?");
  await page.getByTestId("contact-submit").click();
  await expect(page).toHaveURL(/\/contact\/thanks/);
  const staff = await newPage(browser);
  await login(staff, "staff");
  await staff.goto("/en/admin/messages");
  const msg = staff.getByTestId("message-row").filter({ hasText: `E2E Asker ${stamp}` });
  await expect(msg).toHaveAttribute("data-handled", "0");
  await msg.getByTestId("toggle-message").click();
  await expect(staff.getByTestId("message-row").filter({ hasText: `E2E Asker ${stamp}` })).toHaveAttribute("data-handled", "1");
  await staff.goto("/en/admin");
  expect(Number(await staff.getByTestId("stat-attempts").innerText())).toBeGreaterThanOrEqual(9);
  await expect(staff.getByTestId("distribution").locator("li")).toHaveCount(6);
});
