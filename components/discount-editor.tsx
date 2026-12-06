"use client";
// Rabatt für einen ausgewählten Fahrschüler: Eingabe im Büro, automatische Rabattzeile auf jeder Rechnung.
import { useEffect, useState } from "react";
import { BadgePercent, Plus, X } from "lucide-react";
import SearchableSelect from "@/components/searchable-select";
import { DISCOUNT_GROUPS, discountLabel, discountScope, euro, type Discount, type DiscountKind } from "@/lib/discounts";

const empty = { kind: "percent" as DiscountKind, value: "", groups: ["fahrstunden"] as string[], reason: "", validFrom: "", validTo: "", max: "" };

export default function DiscountEditor({ studentId, inline = false }: { studentId: string; inline?: boolean }) {
  const [discounts, setDiscounts] = useState<Discount[] | null>(null);
  const [used, setUsed] = useState<Record<string, number>>({});
  const [form, setForm] = useState(empty);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => { let alive = true; fetch(`/api/students/${studentId}/discounts`, { cache: "no-store" }).then((r) => r.json() as Promise<{ discounts?: Discount[]; used?: Record<string, number>; error?: string }>).then((j) => { if (!alive) return; if (j.error) setMessage(j.error); setDiscounts(j.discounts || []); setUsed(j.used || {}); }).catch(() => alive && setMessage("Rabatte konnten nicht geladen werden.")); return () => { alive = false; }; }, [studentId]);

  async function save(next: Discount[], done: string) {
    setBusy(true); setMessage("");
    try {
      const r = await fetch(`/api/students/${studentId}/discounts`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ discounts: next }) });
      const j = await r.json() as { discounts?: Discount[]; used?: Record<string, number>; error?: string };
      if (!r.ok) { setMessage(j.error || "Rabatt konnte nicht gespeichert werden."); return false; }
      setDiscounts(j.discounts || []); setUsed(j.used || {}); setMessage(done); return true;
    } finally { setBusy(false); }
  }
  async function add() {
    const value = Number(String(form.value).replace(",", "."));
    const d = { id: crypto.randomUUID(), kind: form.kind, value: form.kind === "percent" ? value : Math.round(value * 100), groups: form.groups, reason: form.reason.trim(), validFrom: form.validFrom, validTo: form.validTo, maxCents: form.max ? Math.round(Number(String(form.max).replace(",", ".")) * 100) : 0, active: true, createdAt: new Date().toISOString() };
    if (await save([...(discounts || []), d], "Rabatt gespeichert. Er wird ab der nächsten Rechnung automatisch abgezogen.")) { setForm(empty); setOpen(false); }
  }
  const end = (d: Discount) => { if (confirm(`Rabatt „${d.reason}“ beenden?\n\nBereits gestellte Rechnungen bleiben unverändert. Neue Rechnungen enthalten den Rabatt nicht mehr.`)) void save((discounts || []).map((x) => x.id === d.id ? { ...x, active: false } : x), "Rabatt beendet."); };
  const remove = (d: Discount) => { if (confirm(`Rabatt „${d.reason}“ löschen?`)) void save((discounts || []).filter((x) => x.id !== d.id), "Rabatt gelöscht."); };
  const unit = form.kind === "percent" ? "%" : "€ brutto";

  const list = discounts === null ? <p className="discount-muted">Wird geladen …</p> : !discounts.length ? <strong className="discount-none">Kein Rabatt – es gelten die normalen Preise</strong> : null;
  if (inline) return <>
    <div className="agreement-value discount-inline">{list}{discounts?.map((d) => <div key={d.id} className={`discount-row ${d.active ? "" : "is-ended"}`}><div><strong>{discountLabel(d)}</strong><small>{discountScope(d)}</small><small>Bisher gewährt: <b>{euro(used[d.id] || 0)}</b>{d.active ? "" : " · beendet"}</small></div>{d.active ? <button type="button" className="secondary-button" disabled={busy} onClick={() => end(d)}>Beenden</button> : null}{!used[d.id] && <button type="button" className="icon-button" title="Löschen" aria-label="Rabatt löschen" disabled={busy} onClick={() => remove(d)}><X size={16} /></button>}</div>)}
    {message && <p className="discount-message" role="status">{message}</p>}</div>
    <div className="agreement-action">{!open && <button type="button" className="secondary-button" disabled={busy || discounts === null} onClick={() => setOpen(true)}><Plus size={16} /> Rabatt vereinbaren</button>}</div>
    {open && <div className="agreement-form discount-editor"><div className="discount-form">
      <label className="field-label">Art<SearchableSelect className="form-control" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as DiscountKind })}><option value="percent">Prozent auf Leistungen</option><option value="once">Fester Betrag einmalig</option><option value="per_unit">Fester Betrag je Leistung</option></SearchableSelect></label>
      <label className="field-label">{form.kind === "percent" ? "Rabatt in %" : form.kind === "once" ? "Betrag einmalig (€ brutto)" : "Betrag je Einheit (€ brutto)"}<span className="discount-input"><input className="form-control" inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder={form.kind === "percent" ? "z. B. 10" : "z. B. 5,00"} /><em>{unit}</em></span></label>
      <label className="field-label discount-wide">Grund (steht auf der Rechnung)<input className="form-control" value={form.reason} maxLength={80} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="z. B. Geschwister, Mitarbeiterkind, Aktion Sommer" /></label>
      <fieldset className="discount-groups discount-wide"><legend>Gilt für</legend>{DISCOUNT_GROUPS.map((g) => <label key={g.key} className="check-label"><input type="checkbox" checked={form.groups.includes(g.key)} onChange={(e) => setForm({ ...form, groups: e.target.checked ? [...form.groups, g.key] : form.groups.filter((x) => x !== g.key) })} /> {g.label}</label>)}</fieldset>
      <label className="field-label">Gültig ab (optional)<input className="form-control" type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} /></label>
      <label className="field-label">Gültig bis (optional)<input className="form-control" type="date" value={form.validTo} onChange={(e) => setForm({ ...form, validTo: e.target.value })} /></label>
      {form.kind !== "once" && <label className="field-label">Höchstens insgesamt (optional, € brutto)<input className="form-control" inputMode="decimal" value={form.max} onChange={(e) => setForm({ ...form, max: e.target.value })} placeholder="ohne Grenze" /></label>}
      <div className="discount-actions discount-wide"><button type="button" className="secondary-button" disabled={busy} onClick={() => { setOpen(false); setForm(empty); setMessage(""); }}>Abbrechen</button><button type="button" className="primary-button" disabled={busy || !form.value || !form.reason.trim() || !form.groups.length} onClick={() => void add()}>Rabatt speichern</button></div>
    </div>
    </div>}
  </>;
  return <section className="discount-editor">
    <header><span className="discount-editor-title"><BadgePercent size={18} /> Rabatt</span>{!open && <button type="button" className="secondary-button" disabled={busy || discounts === null} onClick={() => setOpen(true)}><Plus size={16} /> Rabatt vereinbaren</button>}</header>
    {discounts === null ? <p className="discount-muted">Wird geladen …</p> : !discounts.length && !open ? <p className="discount-muted">Kein Rabatt vereinbart. Es gelten die normalen Preise.</p> : null}
    {discounts?.map((d) => <div key={d.id} className={`discount-row ${d.active ? "" : "is-ended"}`}><div><strong>{discountLabel(d)}</strong><small>{discountScope(d)}</small><small>Bisher gewährt: <b>{euro(used[d.id] || 0)}</b>{d.active ? "" : " · beendet"}</small></div>{d.active ? <button type="button" className="secondary-button" disabled={busy} onClick={() => end(d)}>Beenden</button> : null}{!used[d.id] && <button type="button" className="icon-button" title="Löschen" aria-label="Rabatt löschen" disabled={busy} onClick={() => remove(d)}><X size={16} /></button>}</div>)}
    {open && <div className="discount-form">
      <label className="field-label">Art<SearchableSelect className="form-control" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as DiscountKind })}><option value="percent">Prozent auf Leistungen</option><option value="once">Fester Betrag einmalig</option><option value="per_unit">Fester Betrag je Leistung</option></SearchableSelect></label>
      <label className="field-label">{form.kind === "percent" ? "Rabatt in %" : form.kind === "once" ? "Betrag einmalig (€ brutto)" : "Betrag je Einheit (€ brutto)"}<span className="discount-input"><input className="form-control" inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder={form.kind === "percent" ? "z. B. 10" : "z. B. 5,00"} /><em>{unit}</em></span></label>
      <label className="field-label discount-wide">Grund (steht auf der Rechnung)<input className="form-control" value={form.reason} maxLength={80} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="z. B. Geschwister, Mitarbeiterkind, Aktion Sommer" /></label>
      <fieldset className="discount-groups discount-wide"><legend>Gilt für</legend>{DISCOUNT_GROUPS.map((g) => <label key={g.key} className="check-label"><input type="checkbox" checked={form.groups.includes(g.key)} onChange={(e) => setForm({ ...form, groups: e.target.checked ? [...form.groups, g.key] : form.groups.filter((x) => x !== g.key) })} /> {g.label}</label>)}</fieldset>
      <label className="field-label">Gültig ab (optional)<input className="form-control" type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} /></label>
      <label className="field-label">Gültig bis (optional)<input className="form-control" type="date" value={form.validTo} onChange={(e) => setForm({ ...form, validTo: e.target.value })} /></label>
      {form.kind !== "once" && <label className="field-label">Höchstens insgesamt (optional, € brutto)<input className="form-control" inputMode="decimal" value={form.max} onChange={(e) => setForm({ ...form, max: e.target.value })} placeholder="ohne Grenze" /></label>}
      <div className="discount-actions discount-wide"><button type="button" className="secondary-button" disabled={busy} onClick={() => { setOpen(false); setForm(empty); setMessage(""); }}>Abbrechen</button><button type="button" className="primary-button" disabled={busy || !form.value || !form.reason.trim() || !form.groups.length} onClick={() => void add()}>Rabatt speichern</button></div>
    </div>}
    {message && <p className="discount-message" role="status">{message}</p>}
  </section>;
}
