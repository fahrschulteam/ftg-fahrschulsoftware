"use client";

import { useEffect, useState } from "react";
import { BookOpenCheck, CheckCircle2, Clock3, ExternalLink, RefreshCw, UserRound } from "lucide-react";

type Student = { id: string; firstName: string; lastName: string; birthDate: string; email: string; phone: string; branch: string; licenseClass: string; status: string; assignedInstructorIds?: string[]; data: Record<string, string | boolean> };

export default function ClickLearnPanel({ student, reload, setMessage }: { student: Student; reload: () => Promise<void>; setMessage: (value: string) => void }) {
  const [externalId, setExternalId] = useState("");
  const [progress, setProgress] = useState("0");
  const [lastActivity, setLastActivity] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setExternalId(String(student.data.clickLearnUserId || ""));
    setProgress(String(student.data.clickLearnProgress || "0"));
    setLastActivity(String(student.data.clickLearnLastActivity || ""));
  }, [student]);

  async function save() {
    setBusy(true);
    try {
      const value = String(Math.max(0, Math.min(100, Number(progress) || 0)));
      const response = await fetch(`/api/students/${student.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...student, data: { ...student.data, clickLearnUserId: externalId.trim(), clickLearnProgress: value, clickLearnLastActivity: lastActivity, clickLearnUpdatedAt: new Date().toISOString(), clickLearnSource: "manuell" } }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Lernstand konnte nicht gespeichert werden.");
      setMessage("CLICK-&-LEARN-Zuordnung und Lernstand wurden gespeichert.");
      await reload();
    } catch (reason) { setMessage(reason instanceof Error ? reason.message : "Lernstand konnte nicht gespeichert werden."); }
    finally { setBusy(false); }
  }

  const progressValue = Math.max(0, Math.min(100, Number(progress) || 0));
  return <div className="click-learn-student-layout">
    <section className="detail-card click-learn-student-summary"><header><div className="click-learn-logo"><BookOpenCheck /></div><div><span>DEGENER · CLICK &amp; LEARN 360°</span><h2>Lernstand</h2></div></header><div className="learning-total"><div><strong>{progressValue} %</strong><span>Bearbeitungsstand</span></div><i><b style={{ width: `${progressValue}%` }} /></i></div><div className="learning-meta"><span><UserRound /> {externalId || "Noch nicht zugeordnet"}</span><span><Clock3 /> {lastActivity ? new Date(`${lastActivity}T12:00:00`).toLocaleDateString("de-DE") : "Keine Lernaktivität"}</span><span><RefreshCw /> Manuell gepflegt</span></div></section>
    <section className="detail-card click-learn-student-form"><h2>Zuordnung und Lernstand</h2><p>Diese Angaben werden manuell gepflegt. Eine Verbindung zu CLICK &amp; LEARN besteht nicht.</p><div className="click-learn-form-grid"><label className="field-label">CLICK-&-LEARN-Benutzerkennung<input className="form-control" value={externalId} onChange={(event) => setExternalId(event.target.value)} placeholder="Benutzername oder externe ID" /></label><label className="field-label">Bearbeitungsstand in %<input className="form-control" type="number" min="0" max="100" value={progress} onChange={(event) => setProgress(event.target.value)} /></label><label className="field-label">Letzte Lernaktivität<input className="form-control" type="date" value={lastActivity} onChange={(event) => setLastActivity(event.target.value)} /></label></div><div className="click-learn-form-actions"><a className="secondary-button" href="https://fahrschule.click-learn.info/" target="_blank" rel="noreferrer"><ExternalLink size={16} /> CLICK &amp; LEARN öffnen</a><button className="primary-button" disabled={busy} onClick={() => void save()}><CheckCircle2 size={16} /> {busy ? "Wird gespeichert …" : "Lernstand speichern"}</button></div></section>
  </div>;
}
