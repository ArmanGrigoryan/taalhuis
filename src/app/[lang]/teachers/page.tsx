import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { db } from "@/lib/db";
import { publicTeachers } from "@/lib/school";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/teachers">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.teachersTitle, description: d.meta.teachersDesc, alternates: alternates(lang, "/teachers") };
}

export default async function Teachers({ params }: PageProps<"/[lang]/teachers">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const teachers = await publicTeachers();
  const courses = await db.course.findMany({ where: { published: true, teacherId: { in: teachers.map((t) => t.id) } }, select: { slug: true, teacherId: true, titleEn: true, titleNl: true, titleFr: true, level: true } });
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="eyebrow">{d.nav.teachers}</p>
      <h1 className="mt-2 text-5xl">{d.teachers.title}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">{d.teachers.lead}</p>
      <ul className="mt-10 grid gap-6 md:grid-cols-3" data-testid="teachers">
        {teachers.map((t) => (
          <li key={t.id} className={`bubble pal-${t.palette} p-5`} data-testid="teacher">
            <h2 className="text-2xl">{t.name}</h2>
            <p className="mt-2 text-sm">{pick(t, "bio", lang)}</p>
            <p className="mt-3 text-sm"><strong>{d.teachers.teaches}:</strong> {t.languages.map((l) => d.lang[l as "en"]).join(", ")}</p>
            <p className="mt-2 text-sm"><strong>{d.teachers.courses}:</strong></p>
            <ul className="mt-1 grid gap-1 text-sm">{courses.filter((c) => c.teacherId === t.id).map((c) => <li key={c.slug}><Link className="underline underline-offset-4" href={`/${lang}/courses/${c.slug}`}>{pick(c, "title", lang)} ({c.level})</Link></li>)}</ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
