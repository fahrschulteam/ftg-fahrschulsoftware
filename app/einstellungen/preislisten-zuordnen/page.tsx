'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import '@/app/auswertungen/reports.css';
type Item = { studentId: string; studentNo: string; name: string; licenseClass: string; referenceDate?: string; referenceSource?: string; effectiveFrom?: string; label?: string; reason?: string };
type Plan = { assign: Item[]; review: Item[]; versions: number; error?: string };
const de = (v = '') => v ? v.slice(0, 10).split('-').reverse().join('.') : '–';

// Preislisten den Schülern zuordnen: erst Vorschau, dann nach Bestätigung speichern.
export default function PriceListBulkPage() {
  const [plan, setPlan] = useState<Plan | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState('');
  async function load() { try { const r = await fetch('/api/price-list-bulk', { cache: 'no-store' }), j = await r.json() as Plan; if (!r.ok) throw Error(j.error || 'Vorschau fehlgeschlagen.'); setPlan(j); } catch (e) { setError((e as Error).message); } }
  useEffect(() => { let active = true; fetch('/api/price-list-bulk', { cache: 'no-store' }).then(async r => { const j = await r.json() as Plan; if (!active) return; if (!r.ok) setError(j.error || 'Vorschau fehlgeschlagen.'); else setPlan(j); }).catch(() => { if (active) setError('Vorschau fehlgeschlagen.'); }); return () => { active = false; }; }, []);
  async function apply() {
    if (!plan || !confirm(`${plan.assign.length} Ausbildungen jetzt die angezeigte Preisliste zuordnen? Eine einmal zugeordnete Preisliste kann danach nur über eine Preisänderungsvereinbarung gewechselt werden.`)) return;
    setBusy(true); setError('');
    try { const r = await fetch('/api/price-list-bulk', { method: 'POST' }), j = await r.json() as { saved?: number; error?: string }; if (!r.ok) throw Error(j.error || 'Speichern fehlgeschlagen.'); setDone(`${j.saved ?? 0} Zuordnungen gespeichert.`); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const link = (i: Item) => <a href={`/fahrschueler/${encodeURIComponent(i.studentId)}#akte-training`}>{i.name}</a>;
  return <main className="office-reports-page"><Link className="secondary-button" href="/">Zur Schülerverwaltung</Link>
    <section className="office-report-controls" style={{ marginTop: 24 }}>
      <h1>Preislisten den Schülern zuordnen</h1>
      <p>Jede laufende Ausbildung ohne Preisliste bekommt die Preisliste, die <strong>am Tag des Vertragsabschlusses</strong> galt (ersatzweise am Ausbildungsbeginn). Bereits zugeordnete Preislisten, archivierte Schüler und abgeschlossene Ausbildungen bleiben unverändert.</p>
      <p>Diese Seite zeigt zuerst nur eine <strong>Vorschau</strong>. Gespeichert wird erst nach Klick auf „Zuordnung übernehmen“.</p>
      {error && <p role="alert">{error}</p>}{done && <p role="status"><strong>{done}</strong></p>}
      {!plan && !error && <p>Vorschau wird erstellt …</p>}
      {plan && <>
        {plan.versions === 0 && <p role="alert">Es sind noch keine Preislisten angelegt. Bitte zuerst die Preise in den Einstellungen hinterlegen.</p>}
        <p><strong>{plan.assign.length}</strong> Ausbildungen werden zugeordnet · <strong>{plan.review.length}</strong> bitte von Hand prüfen</p>
        <button className="primary-button" disabled={busy || !plan.assign.length} onClick={() => void apply()}>{busy ? 'Wird gespeichert …' : 'Zuordnung übernehmen'}</button>
        <div className="office-report-document" style={{ marginTop: 24 }}>
          <h2>Vorschau: automatische Zuordnung</h2>
          {plan.assign.length ? <table><thead><tr><th>Schüler</th><th>Nr.</th><th>Klasse</th><th>Stichtag</th><th>Preisliste</th></tr></thead><tbody>{plan.assign.map(i => <tr key={i.studentId + i.licenseClass}><td>{link(i)}</td><td>{i.studentNo}</td><td>{i.licenseClass}</td><td>{de(i.referenceDate)} <small>({i.referenceSource})</small></td><td>{i.label}</td></tr>)}</tbody></table> : <p>Keine offenen Zuordnungen.</p>}
          <h2>Prüfliste fürs Büro</h2>
          <p>Diese Ausbildungen werden nicht automatisch zugeordnet. Bitte in der Schülerakte unter „Ausbildung &amp; Vereinbarungen“ → „Bearbeiten“ die Preisliste von Hand wählen.</p>
          {plan.review.length ? <table><thead><tr><th>Schüler</th><th>Nr.</th><th>Klasse</th><th>Grund</th></tr></thead><tbody>{plan.review.map(i => <tr key={i.studentId + i.licenseClass}><td>{link(i)}</td><td>{i.studentNo}</td><td>{i.licenseClass}</td><td>{i.reason}</td></tr>)}</tbody></table> : <p>Nichts zu prüfen.</p>}
        </div>
      </>}
    </section></main>;
}
