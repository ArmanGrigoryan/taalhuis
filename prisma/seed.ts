import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { questions, shuffled } from "./questions";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }) });
const DAY = 86_400_000;
type T3 = [string, string, string];
type Lvl = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

type C = { title: T3; summary: T3; lang: "en" | "nl" | "fr"; level: Lvl; weekday: number; time: string; weeks: number; cap: number; price: number; mode: "ONLINE" | "ON_SITE"; palette: string; teacher: number; fill: number; wait?: number; startsInWeeks?: number; published?: boolean };
const courses: C[] = [
  { title: ["English for Work", "Engels voor het werk", "Anglais professionnel"], summary: ["Emails, meetings and calls in clear, confident English.", "E-mails, vergaderingen en gesprekken in helder, zelfverzekerd Engels.", "E-mails, réunions et appels dans un anglais clair et confiant."], lang: "en", level: "B1", weekday: 1, time: "18:30", weeks: 10, cap: 12, price: 285, mode: "ONLINE", palette: "sea", teacher: 0, fill: 7 },
  { title: ["English Conversation", "Engelse conversatie", "Conversation anglaise"], summary: ["Speak more, worry less: small-group conversation practice.", "Spreek meer, pieker minder: conversatie in kleine groepen.", "Parlez plus, stressez moins : conversation en petit groupe."], lang: "en", level: "A2", weekday: 2, time: "10:00", weeks: 8, cap: 10, price: 220, mode: "ON_SITE", palette: "sun", teacher: 0, fill: 4 },
  { title: ["Dutch for Beginners", "Nederlands voor beginners", "Néerlandais pour débutants"], summary: ["Your first twelve weeks of Dutch: greetings, shopping and small talk.", "Je eerste twaalf weken Nederlands: begroeten, winkelen en praatjes maken.", "Vos douze premières semaines de néerlandais : salutations, courses et conversation."], lang: "nl", level: "A1", weekday: 3, time: "19:00", weeks: 12, cap: 6, price: 310, mode: "ON_SITE", palette: "leaf", teacher: 2, fill: 6, wait: 2 },
  { title: ["Dutch Writing Lab", "Schrijflab Nederlands", "Atelier d'écriture en néerlandais"], summary: ["Write clearer emails and reports with weekly feedback.", "Schrijf duidelijkere e-mails en rapporten met wekelijkse feedback.", "Rédigez des e-mails et rapports plus clairs avec un retour hebdomadaire."], lang: "nl", level: "B2", weekday: 4, time: "18:00", weeks: 8, cap: 8, price: 260, mode: "ON_SITE", palette: "ink", teacher: 2, fill: 3 },
  { title: ["French Basics", "Frans: de basis", "Français : les bases"], summary: ["Speak from day one: pronunciation, numbers and everyday phrases.", "Spreek vanaf dag één: uitspraak, cijfers en alledaagse zinnen.", "Parlez dès le premier jour : prononciation, nombres et phrases du quotidien."], lang: "fr", level: "A1", weekday: 6, time: "10:00", weeks: 10, cap: 10, price: 250, mode: "ON_SITE", palette: "rose", teacher: 1, fill: 5 },
  { title: ["Business French", "Zakelijk Frans", "Français des affaires"], summary: ["Negotiate, present and write in professional French.", "Onderhandel, presenteer en schrijf in professioneel Frans.", "Négociez, présentez et rédigez en français professionnel."], lang: "fr", level: "B2", weekday: 2, time: "18:30", weeks: 8, cap: 8, price: 290, mode: "ONLINE", palette: "ink", teacher: 1, fill: 2 },
  { title: ["English Debate Club", "Engelse debatclub", "Club de débat en anglais"], summary: ["Argue a point, change your mind, and enjoy it.", "Verdedig een standpunt, verander van mening en geniet ervan.", "Défendez un point de vue, changez d'avis et prenez-y plaisir."], lang: "en", level: "C1", weekday: 3, time: "18:00", weeks: 8, cap: 8, price: 270, mode: "ON_SITE", palette: "sea", teacher: 0, fill: 3, startsInWeeks: 1 },
  { title: ["Dutch Step by Step", "Nederlands stap voor stap", "Néerlandais pas à pas"], summary: ["For learners who know the basics and want to speak freely.", "Voor leerders die de basis kennen en vrij willen spreken.", "Pour ceux qui connaissent les bases et veulent parler librement."], lang: "nl", level: "A2", weekday: 1, time: "10:00", weeks: 10, cap: 10, price: 280, mode: "ON_SITE", palette: "leaf", teacher: 2, fill: 4, startsInWeeks: 1 },
  { title: ["French Conversation", "Franse conversatie", "Conversation française"], summary: ["Lunch-break conversation with a native speaker.", "Conversatie in de lunchpauze met een moedertaalspreker.", "Conversation à l'heure du déjeuner avec une locutrice native."], lang: "fr", level: "B1", weekday: 5, time: "12:30", weeks: 8, cap: 10, price: 215, mode: "ONLINE", palette: "rose", teacher: 1, fill: 3, startsInWeeks: 1 },
  { title: ["English Starter", "Engels voor starters", "Anglais pour débutants"], summary: ["From zero to your first real conversations.", "Van nul naar je eerste echte gesprekken.", "De zéro à vos premières vraies conversations."], lang: "en", level: "A1", weekday: 4, time: "19:00", weeks: 12, cap: 12, price: 300, mode: "ON_SITE", palette: "sun", teacher: 0, fill: 5, startsInWeeks: 2 },
  { title: ["English Writing Clinic (finished)", "Engels schrijfkliniek (afgelopen)", "Clinique d'écriture anglaise (terminé)"], summary: ["A finished course kept in the data to show it is not listed.", "Een afgelopen cursus die in de data blijft om te tonen dat hij niet getoond wordt.", "Un cours terminé conservé dans les données pour montrer qu'il n'est pas listé."], lang: "en", level: "B1", weekday: 1, time: "18:30", weeks: 6, cap: 8, price: 200, mode: "ON_SITE", palette: "ink", teacher: 0, fill: 6, startsInWeeks: -20 },
  { title: ["Draft: Italian for Travellers", "Concept: Italiaans voor reizigers", "Brouillon : italien pour voyageurs"], summary: ["Unpublished: never shown to visitors.", "Niet gepubliceerd: nooit zichtbaar voor bezoekers.", "Non publié : jamais visible pour les visiteurs."], lang: "fr", level: "A1", weekday: 5, time: "10:00", weeks: 6, cap: 8, price: 180, mode: "ON_SITE", palette: "rose", teacher: 1, fill: 0, published: false },
];

async function main() {
  await db.activityLog.deleteMany();
  await db.message.deleteMany();
  await db.testAttempt.deleteMany();
  await db.testQuestion.deleteMany();
  await db.enrolment.deleteMany();
  await db.course.deleteMany();
  await db.teacher.deleteMany();
  await db.user.deleteMany();

  const hash = await bcrypt.hash("demo1234", 10);
  await db.user.create({ data: { email: "owner@taalhuis.demo", name: "Demo Owner", passwordHash: hash, role: "OWNER" } });
  await db.user.create({ data: { email: "staff@taalhuis.demo", name: "Demo Secretary", passwordHash: hash, role: "STAFF" } });
  const tUsers = [
    await db.user.create({ data: { email: "teacher@taalhuis.demo", name: "Anna Verstraeten", passwordHash: hash, role: "TEACHER" } }),
    await db.user.create({ data: { email: "teacher2@taalhuis.demo", name: "Julien Moreau", passwordHash: hash, role: "TEACHER" } }),
    await db.user.create({ data: { email: "teacher3@taalhuis.demo", name: "Sofie De Clercq", passwordHash: hash, role: "TEACHER" } }),
  ];
  const teachers = [
    await db.teacher.create({ data: { name: "Anna Verstraeten", bioEn: "Taught English in Antwerp for twelve years; loves a good debate.", bioNl: "Gaf twaalf jaar Engels in Antwerpen; houdt van een goed debat.", bioFr: "Enseigne l'anglais à Anvers depuis douze ans ; adore un bon débat.", languages: ["en", "nl"], palette: "sea", userId: tUsers[0].id } }),
    await db.teacher.create({ data: { name: "Julien Moreau", bioEn: "From Lyon, teaching French through conversation and cooking vocabulary.", bioNl: "Afkomstig uit Lyon, geeft Frans via conversatie en kookvocabulaire.", bioFr: "Originaire de Lyon, enseigne le français par la conversation et le vocabulaire culinaire.", languages: ["fr", "en"], palette: "rose", userId: tUsers[1].id } }),
    await db.teacher.create({ data: { name: "Sofie De Clercq", bioEn: "A Dutch teacher who makes grammar feel like a game.", bioNl: "Lerares Nederlands die van grammatica een spel maakt.", bioFr: "Professeure de néerlandais qui fait de la grammaire un jeu.", languages: ["nl", "fr"], palette: "leaf", userId: tUsers[2].id } }),
  ];

  for (const lang of ["en", "nl", "fr"] as const) {
    for (const [i, q] of questions[lang].entries()) {
      const s = shuffled(q, i);
      await db.testQuestion.create({ data: { language: lang, position: i + 1, level: s.level, prompt: s.prompt, options: s.options, correct: s.correct } });
    }
  }

  const today = new Date();
  const base = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const todayWd = ((base.getUTCDay() + 6) % 7) + 1;
  const names = ["Noor", "Ben", "Chloé", "Dirk", "Eva", "Floor", "Gaston", "Hanne", "Ines", "Jules", "Kato", "Lars"];
  let n = 0;
  for (const c of courses) {
    const first = ((c.weekday - todayWd + 7) % 7) + 7 * (c.startsInWeeks ?? 0);
    const startDate = new Date(base.getTime() + first * DAY);
    const slug = `${c.title[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${c.level.toLowerCase()}-${startDate.toISOString().slice(0, 7)}`;
    const [h, m] = c.time.split(":").map(Number);
    const course = await db.course.create({
      data: { slug, language: c.lang, level: c.level, titleEn: c.title[0], titleNl: c.title[1], titleFr: c.title[2], summaryEn: c.summary[0], summaryNl: c.summary[1], summaryFr: c.summary[2], startDate, weeks: c.weeks, startMinute: h * 60 + m, durationMin: 90, capacity: c.cap, priceCents: c.price * 100, mode: c.mode, palette: c.palette, published: c.published ?? true, teacherId: teachers[c.teacher].id },
    });
    for (let i = 0; i < c.fill; i++) {
      n++;
      await db.enrolment.create({ data: { courseId: course.id, name: `${names[(n + i) % names.length]} ${["Peeters", "Janssens", "Maes", "Jacobs", "Mertens"][n % 5]}`, email: `student${n}@example.com`, status: "ENROLLED", placement: c.level, token: randomBytes(18).toString("base64url"), createdAt: new Date(Date.now() - (30 - i) * DAY) } });
    }
    for (let w = 0; w < (c.wait ?? 0); w++) {
      n++;
      await db.enrolment.create({ data: { courseId: course.id, name: `Waiting ${names[w]}`, email: `wait${n}@example.com`, status: "WAITLIST", token: randomBytes(18).toString("base64url"), createdAt: new Date(Date.now() - (3 - w) * DAY) } });
    }
  }

  for (const [lang, level, correct] of [["en", "B1", 6], ["en", "A2", 4], ["nl", "A1", 2], ["fr", "B2", 8], ["en", "C1", 10], ["fr", "A2", 4]] as const) {
    await db.testAttempt.create({ data: { language: lang, level, correct, total: 12, createdAt: new Date(Date.now() - n * 3_600_000) } });
    n++;
  }
  await db.message.create({ data: { name: "Pat Willems", email: "pat@example.com", topic: "Company lessons", body: "Do you give English lessons on site for a team of eight people?", locale: "en" } });
  await db.message.create({ data: { name: "Marie Claes", email: "marie@example.com", topic: "Niveau", body: "Je ne suis pas sûre de mon niveau de néerlandais. Puis-je faire un test oral ?", locale: "fr" } });
  await db.message.create({ data: { name: "Jan Peeters", email: "jan@example.com", topic: "Factuur", body: "Kan ik een factuur krijgen voor mijn cursus op naam van mijn bedrijf?", locale: "nl", handled: true } });

  console.log(`Seeded: ${courses.length} courses, 3 teachers with logins, 36 placement questions (12 per language), enrolments with a full course and a waiting list, 3 messages. Logins: owner@taalhuis.demo / staff@taalhuis.demo / teacher@taalhuis.demo (Anna), teacher2@ (Julien), teacher3@ (Sofie), password demo1234.`);
}

main().finally(() => db.$disconnect());
