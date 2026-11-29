"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SchoolError, enrol } from "@/lib/school";

export type EnrolState = { error?: string } | null;

export async function enrolAction(lang: string, courseId: string, _prev: EnrolState, fd: FormData): Promise<EnrolState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const l = lang === "nl" || lang === "fr" ? lang : "en";
  let token: string;
  try {
    token = (await enrol(courseId, { name: s("name"), email: s("email"), placement: s("placement") || undefined, locale: l, website: s("website") })).token;
  } catch (e) {
    if (e instanceof SchoolError) return { error: e.code };
    throw e;
  }
  revalidatePath(`/${l}`, "layout");
  redirect(`/${l}/enrolment/${token}?new=1`);
}
