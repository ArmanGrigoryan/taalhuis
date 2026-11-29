"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SchoolError, cancelByToken } from "@/lib/school";

export async function cancelAction(lang: string, token: string) {
  const l = lang === "nl" || lang === "fr" ? lang : "en";
  try {
    await cancelByToken(token);
  } catch (e) {
    if (e instanceof SchoolError) redirect(`/${l}/enrolment/${token}?err=${e.code}`);
    throw e;
  }
  revalidatePath(`/${l}`, "layout");
  redirect(`/${l}/enrolment/${token}?cancelled=1`);
}
