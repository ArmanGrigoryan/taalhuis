import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { locales, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

// Public pages only: home, courses, every published course, test start, timetable, teachers, contact. Enrolment pages, results, admin and login are excluded.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const courses = await db.course.findMany({ where: { published: true }, select: { slug: true } });
  const paths = ["", "/courses", "/test", "/timetable", "/teachers", "/contact", ...courses.map((c) => `/courses/${c.slug}`)];
  return paths.flatMap((p) =>
    locales.map((l) => ({
      url: `${siteUrl}/${l}${p}`,
      changeFrequency: p.startsWith("/courses/") ? ("weekly" as const) : ("monthly" as const),
      priority: p === "" ? 1 : p.startsWith("/courses/") ? 0.7 : 0.8,
      alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${siteUrl}/${x}${p}`])) },
    })),
  );
}
