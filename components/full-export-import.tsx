"use client";
import { useRef, useState } from "react";
import { ChevronRight, Database, FileJson } from "lucide-react";
import { isFullExport, list, str, type FullExport, type LegacyRecord } from "@/lib/full-export";

type Job = { kind: "branch" | "staff" | "vehicle" | "student"; records: LegacyRecord[] };
class ImportRequestError extends Error {
  constructor(message: string, readonly retryable: boolean) { super(message); }
}
export default function FullExportImport({ afterSave }: { afterSave: (text: string) => Promise<void> }) {
  const exportRef = useRef<FullExport | null>(null);
  const runRef = useRef("");
  const nextRef = useRef(0);
  const [fileName, setFileName] = useState("");
  const [counts, setCounts] = useState({ students: 0, branches: 0, staff: 0, vehicles: 0, contracts: 0, missingContracts: 0, practical: 0, theory: 0, otherWork: 0, vehicleUses: 0, invoices: 0, payments: 0 });
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [done, setDone] = useState(false);
  async function choose(file?: File) {
    if (!file) return;
    setError(""); setDone(false); setProgress(0); runRef.current = ""; nextRef.current = 0; exportRef.current = null;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isFullExport(parsed) || str(parsed.Fahrschule.Name) !== "Fahrschulteam Thorsten Gels") throw Error("Bitte den vollständigen DEGENER-Export der FTG-Fahrschule im Format 2.1 auswählen.");
      const branches = parsed.Fahrschule.Filialen;
      const students = branches.flatMap(branch => list(branch.Fahrschueler));
      const missingContracts = students.filter(student => student.Aktiv === true && !list(student.Ausbildungen).some(training => str(training.Vertragsabschluss))).length;
      setCounts({ students: students.length, branches: branches.length, staff: parsed.Fahrschule.Fahrlehrer.length, vehicles: parsed.Fahrschule.Fahrzeuge.length, contracts: students.filter(student => list(student.Ausbildungen).some(training => str(training.Vertragsabschluss))).length, missingContracts,
        practical: parsed.Fahrschule.Fahrlehrer.reduce((n,row)=>n+list(row.Fahrstunden).length,0),
        theory: parsed.Fahrschule.Fahrlehrer.reduce((n,row)=>n+list(row.Theorieunterrichte).length,0),
        otherWork: parsed.Fahrschule.Fahrlehrer.reduce((n,row)=>n+list(row.SonstigeBeruflicheTaetigkeiten).length,0),
        vehicleUses: parsed.Fahrschule.Fahrzeuge.reduce((n,row)=>n+list(row.Nutzungen).length,0),
        invoices: students.reduce((n,row)=>n+list(row.Rechnungen).length,0),payments:students.reduce((n,row)=>n+list(row.Zahlungen).length,0) });
      exportRef.current = parsed; setFileName(file.name);
      const checkpoint = localStorage.getItem(`ftg-full-export:${file.name}:${file.size}:${file.lastModified}`);
      if (checkpoint) { try { const saved = JSON.parse(checkpoint) as {runId:string;next:number}; runRef.current=saved.runId; nextRef.current=saved.next; setProgress(Math.round(saved.next / (Math.ceil(students.length/10)+branches.length+parsed.Fahrschule.Fahrlehrer.length+parsed.Fahrschule.Fahrzeuge.length)*100)); } catch { /* restart */ } }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Datei konnte nicht gelesen werden."); }
  }
  async function send(body: Record<string, unknown>) {
    // Only batch writes are safe to repeat; starting a run must happen once.
    const attempts = body.mode === "batch" ? 3 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const response = await fetch("/api/import/full-export", { method: "POST", headers: { "content-type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });
        const text = await response.text();
        let result: { error?: string; runId?: string; ok?: boolean };
        try {
          const parsed: unknown = JSON.parse(text);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error();
          result = parsed;
        } catch {
          throw new ImportRequestError("Der Server hat den Importabschnitt unterbrochen oder keine gültige Antwort geliefert.", response.ok || [408, 429, 500, 502, 503, 504].includes(response.status));
        }
        if (!response.ok) throw new ImportRequestError(result.error || "Importabschnitt fehlgeschlagen.", [408, 429, 500, 502, 503, 504].includes(response.status));
        if (body.mode === "start" ? !result.runId : result.ok !== true) throw new ImportRequestError("Der Server hat den Importschritt nicht bestätigt.", true);
        setNotice("");
        return result;
      } catch (cause) {
        const retryable = !(cause instanceof ImportRequestError) || cause.retryable;
        if (!retryable || attempt + 1 === attempts) throw cause;
        setNotice(`Verbindung unterbrochen. Dieser Datensatz wird erneut versucht (${attempt + 1}/${attempts - 1}).`);
        await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    }
    throw Error("Importabschnitt fehlgeschlagen.");
  }
  async function start() {
    const data = exportRef.current;
    if (!data || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (!runRef.current) {
        const started = await send({ mode: "start", meta: data.Meta, school: data.Fahrschule.Name, counts, fileName });
        runRef.current = started.runId || "";
      }
      const school = data.Fahrschule;
      const jobs: Job[] = [
        { kind: "branch", records: school.Filialen.map(({ Fahrschueler: _students, ...rest }) => rest) },
        { kind: "staff", records: school.Fahrlehrer },
        { kind: "vehicle", records: school.Fahrzeuge },
        { kind: "student", records: school.Filialen.flatMap(branch => list(branch.Fahrschueler).map(student => ({ branch: str(branch.Name), student }))) },
      ];
      const chunks = jobs.flatMap(job => Array.from({ length: Math.ceil(job.records.length / (job.kind === "student" ? 10 : 1)) }, (_, index) => ({ kind: job.kind, records: job.records.slice(index * (job.kind === "student" ? 10 : 1), (index + 1) * (job.kind === "student" ? 10 : 1)) })));
      // Repair earlier runs that skipped branches with an empty school number.
      if (nextRef.current > 0) for (const branch of jobs[0].records) await send({ mode: "batch", runId: runRef.current, kind: "branch", records: [branch] });
      for (let index = nextRef.current; index < chunks.length; index++) {
        // Keep the original ten-student checkpoint numbering for older runs,
        // but process one student per request to avoid long server requests.
        for (const record of chunks[index].records) {
          await send({ mode: "batch", runId: runRef.current, kind: chunks[index].kind, records: [record] });
        }
        nextRef.current = index + 1;
        const file = document.querySelector<HTMLInputElement>('#full-export-file')?.files?.[0];
        if (file) localStorage.setItem(`ftg-full-export:${file.name}:${file.size}:${file.lastModified}`, JSON.stringify({runId:runRef.current,next:nextRef.current}));
        setProgress(Math.round((index + 1) / chunks.length * 100));
      }
      await send({ mode: "finish", runId: runRef.current });
      const file = document.querySelector<HTMLInputElement>('#full-export-file')?.files?.[0];
      if (file) localStorage.removeItem(`ftg-full-export:${file.name}:${file.size}:${file.lastModified}`);
      setDone(true); await afterSave("Der vollständige DEGENER-Export wurde übernommen. Altbestände sind in den Schülerakten abrufbar.");
      exportRef.current = null;
    } catch (cause) { setError(`${cause instanceof Error ? cause.message : "Import fehlgeschlagen."} Derselbe Abschnitt kann erneut versucht werden.`); }
    finally { setBusy(false); setNotice(""); }
  }
  return <details className="settings-disclosure full-export-import">
    <summary>
      <span className="full-export-summary-icon"><Database size={19} /></span>
      <span>
        <strong>Vollständigen DEGENER-Export übernehmen</strong>

      </span>
      <ChevronRight size={18} />
    </summary>
    <div className="full-export-body">

      <label className="full-export-file"><FileJson size={22}/><span><strong>JSON-Export auswählen</strong><small>DEGENER-Gesamtexport im Format 2.1</small></span><input id="full-export-file" type="file" accept=".json,application/json" disabled={busy} onChange={event => void choose(event.target.files?.[0])} /></label>
      {fileName && <p><strong>{fileName}</strong> · {counts.students.toLocaleString("de-DE")} Fahrschüler · {counts.branches} Filialen · {counts.staff} Fahrlehrer · {counts.vehicles} Fahrzeuge · {counts.contracts} Schüler mit Vertragsdatum</p>}
      {fileName && <p>{counts.practical.toLocaleString('de-DE')} Fahrstunden · {counts.theory.toLocaleString('de-DE')} Theorieeinheiten · {counts.otherWork.toLocaleString('de-DE')} sonstige Tätigkeiten · {counts.vehicleUses.toLocaleString('de-DE')} Fahrzeugnutzungen · {counts.invoices.toLocaleString('de-DE')} Rechnungen · {counts.payments.toLocaleString('de-DE')} Zahlungen</p>}
      {fileName && <p><strong>Für den Buchhaltungswechsel prüfen:</strong> Der Export enthält keine vollständigen Rechnungspositionen, keine eindeutige Zuordnung von Zahlungen zu Rechnungen und keine Bank-/Kassenabschlüsse. Alte offene Beträge bleiben zunächst getrennt sichtbar. Vor dem produktiven Wechsel müssen sie mit einer aktuellen Offene-Posten-Liste und den Buchhaltungsständen abgeglichen werden.</p>}
      {fileName && <p>{counts.missingContracts} aktive Schüler haben im Export kein Vertragsdatum. Für sie muss die Unterschrift vor der ersten Fahrt geprüft und erfasst werden.</p>}
      {fileName && !done && <button className="primary-button" disabled={busy} onClick={() => void start()}>{busy ? `Übernahme läuft: ${progress} %` : nextRef.current ? "Übernahme fortsetzen" : "Geprüfte Daten übernehmen"}</button>}
      {busy && <progress value={progress} max={100} style={{ width: "100%", marginTop: 12 }} />}
      {notice && <p role="status">{notice}</p>}
      {done && <p>Übernahme abgeschlossen. Die alten Vorgänge sind in den Schülerakten unter „Verlauf“ verfügbar.</p>}
      {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
    </div>
  </details>;
}
