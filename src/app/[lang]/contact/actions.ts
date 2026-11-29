"use server";

import { redirect } from "next/navigation";
import { SchoolError, createMessage } from "@/lib/school";

export type ContactState = { error?: string } | null;

export async function contactAction(lang: string, _prev: ContactState, fd: FormData): Promise<ContactState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const l = lang === "nl" || lang === "fr" ? lang : "en";
  try {
    await createMessage({ name: s("name"), email: s("email"), topic: s("topic"), body: s("body"), locale: l, website: s("website") });
  } catch (e) {
    if (e instanceof SchoolError) return { error: e.code };
    throw e;
  }
  redirect(`/${l}/contact/thanks`);
}
