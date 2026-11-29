import Link from "next/link";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import type { Lang } from "@/lib/site";
import { LangSwitcher } from "./LangSwitcher";

export function Header({ lang, dict }: { lang: Lang; dict: Dictionary }) {
  const links = [
    { href: `/${lang}/courses`, label: dict.nav.courses },
    { href: `/${lang}/test`, label: dict.nav.test },
    { href: `/${lang}/timetable`, label: dict.nav.timetable },
    { href: `/${lang}/teachers`, label: dict.nav.teachers },
  ];
  return (
    <header className="border-b-2 border-charcoal bg-bg no-print">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-7 gap-y-2 px-4 py-3">
        <Link href={`/${lang}`} className="display flex items-center gap-2 text-2xl text-charcoal" aria-label="Taalhuis">
          <span aria-hidden className="grid h-9 w-9 place-items-center rounded-[0.9rem_0.9rem_0.9rem_0.2rem] bg-brass text-lg text-white">T</span>Taalhuis
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {links.map((l) => <Link key={l.href} href={l.href} className="py-2 font-bold hover:text-brass hover:underline hover:decoration-2 hover:underline-offset-8">{l.label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <Link href={`/${lang}/contact`} className="btn btn-sun !min-h-[40px] !px-4 text-sm">{dict.nav.contact}</Link>
          <LangSwitcher lang={lang} label={dict.nav.language} />
        </div>
      </div>
    </header>
  );
}
