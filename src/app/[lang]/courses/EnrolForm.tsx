"use client";

import { useActionState } from "react";
import { enrolAction, type EnrolState } from "./actions";

type Dict = Record<string, string>;

export function EnrolForm({ lang, courseId, d, errors, waitlist, levels, defaultPlacement }: { lang: string; courseId: string; d: Dict; errors: Record<string, string>; waitlist: boolean; levels: { value: string; label: string }[]; defaultPlacement: string }) {
  const [state, action, pending] = useActionState<EnrolState, FormData>(enrolAction.bind(null, lang, courseId), null);
  const msg = state?.error ? (errors[state.error] ?? errors.generic) : null;
  return (
    <form action={action} className="grid gap-4" aria-label={waitlist ? d.titleWait : d.title}>
      <h2 className="text-2xl">{waitlist ? d.titleWait : d.title}</h2>
      {waitlist && <p className="rounded-xl border-2 border-charcoal bg-sun p-3 text-sm font-semibold" data-testid="wait-info">{d.waitInfo}</p>}
      <div><label className="label" htmlFor="name">{d.name}</label><input id="name" name="name" autoComplete="name" className="field" required minLength={2} maxLength={80} /></div>
      <div><label className="label" htmlFor="email">{d.email}</label><input id="email" name="email" type="email" autoComplete="email" className="field" required maxLength={120} /></div>
      <div><label className="label" htmlFor="placement">{d.placement}</label>
        <select id="placement" name="placement" className="field" defaultValue={defaultPlacement}><option value="">{d.noPlacement}</option>{levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}</select></div>
      <div className="hp" aria-hidden><label htmlFor="website">{d.hp}</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      {msg && <p className="err" role="alert" data-testid="enrol-error">{msg}</p>}
      <p className="text-xs text-muted">{d.privacy}</p>
      <button className="btn" disabled={pending} data-testid="enrol-submit">{pending ? d.submitting : waitlist ? d.submitWait : d.submit}</button>
    </form>
  );
}
