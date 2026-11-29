import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "../dictionaries";
import { alternates } from "@/lib/site";

const text = {
  en: { t: "Privacy notice (placeholder)", p: ["This is a demo website. Replace this text with your real privacy notice before going live.", "An enrolment stores your name, email and (if you chose to) your placement level, only to run the course. The placement test itself stores no personal data: only the language, the score and the level. Enrolment pages are private links and are not indexed. Demo data is wiped when the demo is reset.", "No cookies are used for tracking and no payment details are collected."] },
  nl: { t: "Privacyverklaring (plaatshouder)", p: ["Dit is een demowebsite. Vervang deze tekst door je echte privacyverklaring voordat je live gaat.", "Een inschrijving bewaart je naam, e-mail en (als je dat koos) je testniveau, enkel om de cursus te organiseren. De niveautest zelf bewaart geen persoonsgegevens: enkel de taal, de score en het niveau. Inschrijvingspagina's zijn privélinks en worden niet geïndexeerd. Demogegevens worden gewist wanneer de demo wordt gereset.", "Er worden geen cookies voor tracking gebruikt en er worden geen betaalgegevens verzameld."] },
  fr: { t: "Notice de confidentialité (espace réservé)", p: ["Ceci est un site de démonstration. Remplacez ce texte par votre véritable notice de confidentialité avant la mise en ligne.", "Une inscription conserve votre nom, e-mail et (si vous l'avez choisi) votre niveau au test, uniquement pour organiser le cours. Le test de niveau lui-même ne conserve aucune donnée personnelle : seulement la langue, le score et le niveau. Les pages d'inscription sont des liens privés et ne sont pas indexées. Les données de démo sont effacées lors de la réinitialisation.", "Aucun cookie de suivi n'est utilisé et aucune donnée de paiement n'est collectée."] },
};

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: text[lang].t, alternates: alternates(lang, "/privacy"), robots: { index: false, follow: true } };
}

export default async function Privacy({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const c = text[lang];
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-4xl">{c.t}</h1>
      {c.p.map((p) => <p key={p} className="mt-4">{p}</p>)}
    </div>
  );
}
