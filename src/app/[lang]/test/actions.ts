"use server";

import { redirect } from "next/navigation";
import { SchoolError, submitTest, testQuestions } from "@/lib/school";

const loc = (lang: string) => (lang === "nl" || lang === "fr" ? lang : "en");

/** Reads the chosen option of each question (empty = skipped) and scores them on the server. */
export async function submitTestAction(lang: string, language: string, fd: FormData) {
  const l = loc(lang);
  let id: string;
  try {
    const qs = await testQuestions(language);
    const given = qs.map((q) => {
      const v = String(fd.get(`q${q.position}`) ?? "");
      return v === "" ? -1 : Number(v);
    });
    id = (await submitTest(language, given)).attemptId;
  } catch (e) {
    if (e instanceof SchoolError) redirect(`/${l}/test/${language}?err=1`);
    throw e;
  }
  redirect(`/${l}/test/result/${id}`);
}
