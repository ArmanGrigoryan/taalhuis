import { notFound } from "next/navigation";
import { getDictionary, hasLocale, type Dictionary } from "../../dictionaries";
import { createTeacherAction, updateTeacherAction } from "../actions";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { LANGS } from "@/lib/rules";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type T = { name: string; bioEn: string; bioNl: string; bioFr: string; languages: string[]; palette: string; active: boolean };
const PALETTES = ["sea", "sun", "rose", "leaf", "ink"];

function TeacherForm({ d, action, t, idp, submit }: { d: Dictionary; action: (fd: FormData) => void | Promise<void>; t?: T; idp: string; submit: string }) {
  const x = d.admin.tc;
  const L = ["En", "Nl", "Fr"] as const;
  return (
    <form action={action} className="grid gap-3 md:grid-cols-3">
      <div className="md:col-span-3"><label className="label" htmlFor={`${idp}-name`}>{x.name}</label><input id={`${idp}-name`} name="name" className="field" required minLength={2} maxLength={60} defaultValue={t?.name} /></div>
      {L.map((l) => <div key={l}><label className="label" htmlFor={`${idp}-bio${l}`}>{x.bio} ({l.toUpperCase()})</label><textarea id={`${idp}-bio${l}`} name={`bio${l}`} className="field" required minLength={10} maxLength={400} defaultValue={t?.[`bio${l}` as "bioEn"]} /></div>)}
      <fieldset><legend className="label">{x.languages}</legend><div className="flex flex-wrap gap-3">{LANGS.map((l) => <label key={l} className="flex items-center gap-2"><input type="checkbox" name="languages" value={l} defaultChecked={t ? t.languages.includes(l) : l === "en"} /> {d.lang[l]}</label>)}</div></fieldset>
      <div><label className="label" htmlFor={`${idp}-palette`}>{x.palette}</label><select id={`${idp}-palette`} name="palette" className="field" defaultValue={t?.palette ?? "sea"}>{PALETTES.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
      <label className="flex items-end gap-2 pb-3"><input type="checkbox" name="active" defaultChecked={t?.active ?? true} /> {x.active}</label>
      <div className="md:col-span-3"><button className="btn" data-testid={`${idp}-submit`}>{submit}</button></div>
    </form>
  );
}

export default async function TeachersAdmin({ params, searchParams }: PageProps<"/[lang]/admin/teachers">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const x = d.admin.tc;
  const rows = await db.teacher.findMany({ orderBy: { name: "asc" }, include: { user: { select: { email: true } } } });
  return (
    <div>
      <h1 className="text-4xl">{x.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <ul className="mt-4 grid gap-4" data-testid="teachers">
        {rows.map((t) => (
          <li key={t.id} className="card" data-testid="teacher-row">
            <h2 className="text-2xl">{t.name} <span className="text-sm font-normal text-muted">· {x.login}: {t.user?.email ?? x.noLogin}</span></h2>
            <div className="mt-3"><TeacherForm d={d} action={updateTeacherAction.bind(null, lang, t.id)} t={t} idp={`t${t.id.slice(-5)}`} submit={d.admin.save} /></div>
          </li>
        ))}
      </ul>
      <section className="card mt-8" aria-labelledby="new-t">
        <h2 id="new-t" className="mb-3 text-2xl">{x.new}</h2>
        <TeacherForm d={d} action={createTeacherAction.bind(null, lang)} idp="newt" submit={d.admin.create} />
      </section>
    </div>
  );
}
