import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { getDictionary, hasLocale, locales } from "./dictionaries";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { siteUrl } from "@/lib/site";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Taalhuis",
  icons: { icon: "/icon.svg" },
  openGraph: { type: "website", siteName: "Taalhuis" },
  twitter: { card: "summary" },
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <html lang={lang}>
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">{dict.skip}</a>
        <aside aria-label="Demo notice" className="bg-sun px-4 py-2 text-center text-sm font-semibold text-charcoal no-print">{dict.demoBanner}</aside>
        <Header lang={lang} dict={dict} />
        <main id="main" className="flex-1">{children}</main>
        <Footer lang={lang} dict={dict} />
      </body>
    </html>
  );
}
