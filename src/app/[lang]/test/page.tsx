import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { LANGS } from "@/lib/rules";
import { alternates } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/test">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.testTitle, description: d.meta.testDesc, alternates: alternates(lang, "/test") };
}

export default async function TestIndex({ params }: PageProps<"/[lang]/test">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="eyebrow">{d.nav.test}</p>
      <h1 className="mt-2 text-5xl">{d.test.title}</h1>
      <p className="mt-3 text-lg text-muted">{d.test.lead}</p>
      <ul className="mt-8 grid gap-4">
        {LANGS.map((l) => (
          <li key={l}>
            <Link href={`/${lang}/test/${l}`} className={`bubble pal-${l === "en" ? "sea" : l === "nl" ? "sun" : "rose"} flex items-center gap-4 p-5`} data-testid={`start-${l}`}>
              <span className={`lang-badge lang-${l}`} aria-hidden>{l}</span><span className="display text-2xl">{d.test.start.replace("{language}", d.lang[l])}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
