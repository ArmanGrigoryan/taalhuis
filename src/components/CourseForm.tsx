import type { Dictionary } from "@/app/[lang]/dictionaries";
import { LANGS, LEVELS, formatMinute } from "@/lib/rules";

type Co = {
  language: string; level: string; titleEn: string; titleNl: string; titleFr: string; summaryEn: string; summaryNl: string; summaryFr: string; startDate: Date; startMinute: number;
  weeks: number; durationMin: number; capacity: number; priceCents: number; mode: string; palette: string; teacherId: string | null; published: boolean;
};
const PALETTES = ["sea", "sun", "rose", "leaf", "ink"];

/** Shared by "new course" and "edit course": one title and summary per language. */
export function CourseForm({ d, action, c, teachers, submit, idp }: { d: Dictionary; action: (fd: FormData) => void | Promise<void>; c?: Co; teachers: { id: string; name: string }[]; submit: string; idp: string }) {
  const t = d.admin.co;
  const L = ["En", "Nl", "Fr"] as const;
  return (
    <form action={action} className="grid gap-4 md:grid-cols-3">
      {L.map((l) => <div key={`t${l}`}><label className="label" htmlFor={`${idp}-title${l}`}>{t.titleF} ({l.toUpperCase()})</label><input id={`${idp}-title${l}`} name={`title${l}`} className="field" required minLength={2} maxLength={90} defaultValue={c?.[`title${l}` as "titleEn"]} /></div>)}
      {L.map((l) => <div key={`s${l}`}><label className="label" htmlFor={`${idp}-sum${l}`}>{t.summary} ({l.toUpperCase()})</label><textarea id={`${idp}-sum${l}`} name={`summary${l}`} className="field" required minLength={10} maxLength={220} defaultValue={c?.[`summary${l}` as "summaryEn"]} /></div>)}
      <div><label className="label" htmlFor={`${idp}-language`}>{t.language}</label><select id={`${idp}-language`} name="language" className="field" defaultValue={c?.language ?? "en"}>{LANGS.map((l) => <option key={l} value={l}>{d.lang[l]}</option>)}</select></div>
      <div><label className="label" htmlFor={`${idp}-level`}>{t.level}</label><select id={`${idp}-level`} name="level" className="field" defaultValue={c?.level ?? "A1"}>{LEVELS.map((l) => <option key={l} value={l}>{l} – {d.level[l]}</option>)}</select></div>
      <div><label className="label" htmlFor={`${idp}-mode`}>{t.mode}</label><select id={`${idp}-mode`} name="mode" className="field" defaultValue={c?.mode ?? "ON_SITE"}><option value="ON_SITE">{d.mode.ON_SITE}</option><option value="ONLINE">{d.mode.ONLINE}</option></select></div>
      <div><label className="label" htmlFor={`${idp}-start`}>{t.startDate}</label><input id={`${idp}-start`} name="startDate" type="date" className="field" required defaultValue={c?.startDate.toISOString().slice(0, 10)} /></div>
      <div><label className="label" htmlFor={`${idp}-time`}>{t.time}</label><input id={`${idp}-time`} name="time" type="time" className="field" required defaultValue={c ? formatMinute(c.startMinute) : "18:30"} /></div>
      <div><label className="label" htmlFor={`${idp}-weeks`}>{t.weeks}</label><input id={`${idp}-weeks`} name="weeks" type="number" min={1} max={52} step={1} className="field" required defaultValue={c?.weeks ?? 10} /></div>
      <div><label className="label" htmlFor={`${idp}-dur`}>{t.duration}</label><input id={`${idp}-dur`} name="durationMin" type="number" min={30} max={300} step={5} className="field" required defaultValue={c?.durationMin ?? 90} /></div>
      <div><label className="label" htmlFor={`${idp}-cap`}>{t.capacity}</label><input id={`${idp}-cap`} name="capacity" type="number" min={1} max={60} step={1} className="field" required defaultValue={c?.capacity ?? 10} /></div>
      <div><label className="label" htmlFor={`${idp}-price`}>{t.price}</label><input id={`${idp}-price`} name="priceEur" type="number" min={0} max={5000} step="0.01" className="field" required defaultValue={c ? (c.priceCents / 100).toFixed(2) : "250.00"} /></div>
      <div><label className="label" htmlFor={`${idp}-teacher`}>{t.teacher}</label><select id={`${idp}-teacher`} name="teacherId" className="field" defaultValue={c?.teacherId ?? ""}><option value="">{t.noTeacher}</option>{teachers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
      <div><label className="label" htmlFor={`${idp}-palette`}>{t.palette}</label><select id={`${idp}-palette`} name="palette" className="field" defaultValue={c?.palette ?? "sea"}>{PALETTES.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
      <label className="flex items-end gap-2 pb-3"><input type="checkbox" name="published" defaultChecked={c?.published ?? true} /> {t.published}</label>
      <div className="md:col-span-3"><button className="btn" data-testid={`${idp}-submit`}>{submit}</button></div>
    </form>
  );
}
