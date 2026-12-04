"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Edits stay in this print copy; no student data or shared templates are changed. */
export default function EditablePrintSection({ children, title }: { children: ReactNode; title: string }) {
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [revision, setRevision] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function reset() {
    if (!window.confirm("Die Änderungen auf dieser Druckseite verwerfen und die ursprünglichen Angaben wiederherstellen?")) return;
    setRevision(value => value + 1); setDirty(false); setEditing(false);
  }
  return <>
    <div className="print-edit-tools print-no-print">
      <button type="button" aria-pressed={editing} onClick={() => setEditing(value => !value)}>{editing ? "Bearbeitung beenden" : "Diese Seite bearbeiten"}</button>
      {dirty && <button type="button" onClick={reset}>Änderungen zurücksetzen</button>}
      <span role="status">{editing ? "Text anklicken und ändern. Änderungen gelten nur für diesen Ausdruck." : dirty ? "Für diesen Ausdruck geändert · nicht in der Schülerakte gespeichert" : ""}</span>
    </div>
    <div key={revision} ref={body} className={`contract-page-body editable-print-body ${editing ? "is-editing" : ""}`} contentEditable={editing ? "plaintext-only" : false} suppressContentEditableWarning role={editing ? "textbox" : undefined} aria-label={editing ? `${title} bearbeiten` : undefined} aria-multiline={editing ? true : undefined} onInput={() => setDirty(true)}>{children}</div>
  </>;
}
