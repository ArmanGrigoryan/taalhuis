import Link from "next/link";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import type { Lang } from "@/lib/site";

export function Footer({ lang, dict }: { lang: Lang; dict: Dictionary }) {
  return (
    <footer className="mt-24 bg-charcoal text-[#d3d9e6] no-print">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-10 text-sm">
        <div>
          <p className="display text-2xl text-white">Taalhuis</p>
          <p className="mt-1 max-w-xl">{dict.footer.demo}</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-5">
          <Link href={`/${lang}/contact`} className="underline underline-offset-4">{dict.nav.contact}</Link>
          <Link href={`/${lang}/privacy`} className="underline underline-offset-4">{dict.footer.privacy}</Link>
          <Link href={`/${lang}/login`} className="underline underline-offset-4">{dict.nav.admin}</Link>
        </nav>
      </div>
    </footer>
  );
}
