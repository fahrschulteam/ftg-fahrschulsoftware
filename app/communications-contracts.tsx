"use client";
import SearchableSelect from '@/components/searchable-select';
import {displayName,descriptionName} from "@/lib/display-labels";


import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, FilePenLine, Mail, MessageSquareText, Plus, Search, Send, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type StudentRef = { id: string; firstName: string; lastName: string; studentNo: string; email: string; phone: string; licenseClass: string };
type Message = { deliveredAt?:string; providerMessageId?:string; id: string; studentId: string; studentName: string; channel: string; recipient: string; subject: string; body: string; status: string; relatedContractId: string; sentAt: string; createdAt: string };
type Contract = { id: string; contractNo: string; studentId: string; studentName: string; contractType: string; status: string; licenseClass: string; validFrom: string; validUntil: string; amountCents: number; note: string; sentAt: string; signedAt: string; createdAt: string };

const templates = [
  { name: "Termin erinnern", subject: "Erinnerung an deinen Termin", body: "Hallo {{Vorname}},\n\nwir erinnern dich an deinen nächsten Termin bei uns. Bitte melde dich kurz, falls du verhindert bist.\n\nViele Grüße\nDein Fahrschulteam" },
  { name: "Unterlagen fehlen", subject: "Noch fehlende Unterlagen", body: "Hallo {{Vorname}},\n\nfür deine Fahrschülerakte fehlen uns noch Unterlagen. Bitte reiche diese möglichst zeitnah ein.\n\nViele Grüße\nDein Fahrschulteam" },
  { name: "Vertrag bereit", subject: "Dein Ausbildungsvertrag", body: "Hallo {{Vorname}},\n\ndein Ausbildungsvertrag ist zur Prüfung und Unterschrift bereit. Bei Fragen melde dich gerne bei uns.\n\nViele Grüße\nDein Fahrschulteam" },
];

function dateLabel(value: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function channelLabel(value: string) { return value === "sms" ? "SMS" : value === "portal" ? "Fahrschüler-App" : "E-Mail"; }

export default function CommunicationsContracts({ students, notify }: { students: StudentRef[]; notify: (text: string) => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [invoiceChoices,setInvoiceChoices]=useState<{id:string;studentId:string;invoiceNo:string;status:string}[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [contractOpen, setContractOpen] = useState(false);
  const [messageDraft, setMessageDraft] = useState({ studentId: "", relatedInvoiceId: "", channel: "email", recipient: "", subject: "", body: "" });
  const [contractDraft, setContractDraft] = useState({ studentId: "", contractType: "Ausbildungsvertrag", licenseClass: "B", validFrom: new Date().toISOString().slice(0, 10), validUntil: "", amount: "", note: "" });

  async function load() {
    setLoading(true);
    const [m, c, bills] = await Promise.all([fetch("/api/communications"), fetch("/api/contracts"), fetch("/api/invoices")]);
    if(bills.ok){const j=await bills.json() as {invoices?:{id:string;studentId:string;invoiceNo:string;status:string}[]};setInvoiceChoices(j.invoices||[]);}
    const [mj, cj] = await Promise.all([m.json(), c.json()]) as [{ messages?: Message[]; error?: string }, { contracts?: Contract[]; error?: string }];
    setMessages(mj.messages ?? []); setContracts(cj.contracts ?? []);
    if (!m.ok || !c.ok) notify(mj.error ?? cj.error ?? "Kommunikation und Verträge konnten nicht vollständig geladen werden.");
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  const filteredMessages = useMemo(() => messages.filter((item) => `${item.studentName} ${item.subject} ${item.body} ${item.recipient}`.toLowerCase().includes(query.toLowerCase())), [messages, query]);
  const filteredContracts = useMemo(() => contracts.filter((item) => `${item.studentName} ${item.contractNo} ${item.contractType}`.toLowerCase().includes(query.toLowerCase())), [contracts, query]);
  const openContracts = contracts.filter((item) => item.status === "entwurf" || item.status === "zur_unterschrift").length;

  function pickStudent(studentId: string, target: "message" | "contract") {
    const student = students.find((item) => item.id === studentId);
    if (target === "message") setMessageDraft((draft) => ({ ...draft, studentId, relatedInvoiceId:"", recipient: draft.channel === "sms" ? student?.phone ?? "" : student?.email ?? "" }));
    else setContractDraft((draft) => ({ ...draft, studentId, licenseClass: student?.licenseClass || "B" }));
  }
  function applyTemplate(index: number) {
    const template = templates[index]; const student = students.find((item) => item.id === messageDraft.studentId);
    const firstName = student?.firstName || "";
    setMessageDraft((draft) => ({ ...draft, subject: template.subject, body: template.body.replaceAll("{{Vorname}}", firstName) }));
  }
  async function saveMessage(status: "entwurf" | "versendet") {
    setBusy(true);
    const response = await fetch("/api/communications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...messageDraft, status }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) { notify(result.error ?? "Nachricht konnte nicht gespeichert werden."); await load(); }
    else { setComposerOpen(false); setMessageDraft({ studentId: "", relatedInvoiceId: "", channel: "email", recipient: "", subject: "", body: "" }); notify(status === "versendet" && messageDraft.channel === "email" ? "E-Mail wurde über Brevo versendet." : status === "versendet" && messageDraft.channel === "sms" ? "SMS an den Versanddienst übergeben. Zustellung noch nicht bestätigt." : status === "versendet" ? "Versand wurde im Verlauf dokumentiert." : "Nachrichtenentwurf wurde gespeichert."); await load(); }
    setBusy(false);
  }
  async function saveContract() {
    setBusy(true);
    const response = await fetch("/api/contracts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...contractDraft, amountCents: Math.round((Number(contractDraft.amount.replace(",", ".")) || 0) * 100) }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) notify(result.error ?? "Vertrag konnte nicht angelegt werden.");
    else { setContractOpen(false); notify("Vertragsentwurf wurde angelegt."); await load(); }
    setBusy(false);
  }
  async function contractAction(id: string, action: "send" | "sign" | "cancel") {
    setBusy(true);
    const response = await fetch("/api/contracts", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) notify(result.error ?? "Vertragsstatus konnte nicht geändert werden.");
    else { notify(action === "send" ? "Vertrag wurde in der Fahrschüler-App bereitgestellt." : action === "sign" ? "Unterschrift wurde dokumentiert." : "Vertrag wurde storniert."); await load(); }
    setBusy(false);
  }

  return (
    <div className="comms-page">
      <div className="comms-toolbar">
        <label className="comms-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, Betreff oder Vertragsnummer suchen" /></label>
        <button className="secondary-button" onClick={() => setComposerOpen(true)}><MessageSquareText size={17} /> Neue Nachricht</button>
        <button className="primary-button" onClick={() => setContractOpen(true)}><Plus size={17} /> Vertrag anlegen</button>
      </div>
      <div className="comms-stats">
        <div><Mail /><p><strong>{messages.length}</strong><span>Nachrichten im Verlauf</span></p></div>
        <div><Clock3 /><p><strong>{openContracts}</strong><span>Verträge in Bearbeitung</span></p></div>
        <div><ShieldCheck /><p><strong>{contracts.filter((item) => item.status === "unterzeichnet").length}</strong><span>Unterzeichnete Verträge</span></p></div>
      </div>
      <Tabs defaultValue="communications" className="comms-tabs">
        <TabsList><TabsTrigger value="communications">Kommunikation</TabsTrigger><TabsTrigger value="contracts">Verträge</TabsTrigger></TabsList>
        <TabsContent value="communications">
          <section className="core-card comms-card">
            <header><div><h2>Gemeinsamer Verlauf</h2></div><span>{filteredMessages.length} Einträge</span></header>
            <div className="comms-list">
              {filteredMessages.map((item) => <article key={item.id}><div className={`comms-channel comms-channel-${item.channel}`}>{item.channel === "sms" ? <MessageSquareText /> : item.channel === "portal" ? <ShieldCheck /> : <Mail />}</div><div><strong>{item.subject || "Nachricht ohne Betreff"}</strong><span>{item.studentName || "Unbekannter Fahrschüler"} · {channelLabel(item.channel)} · {item.recipient}</span><p>{item.body}</p></div><div className="comms-meta"><em className={`comms-status status-${item.status}`}>{item.deliveredAt?"Zugestellt":displayName(item.status)}</em>{item.deliveredAt&&<small>Zugestellt am {new Date(item.deliveredAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"})}</small>}{(item.channel==="email"||item.channel==="sms")&&item.status==="versendet"&&!item.deliveredAt&&<small>Zustellung noch nicht bestätigt</small>}<time>{dateLabel(item.sentAt || item.createdAt)}</time></div></article>)}
              {!loading && !filteredMessages.length && <div className="comms-empty"><MessageSquareText /><strong>Noch kein Kommunikationsverlauf</strong><span>Erstellen Sie eine Nachricht oder dokumentieren Sie einen Versand.</span></div>}
            </div>
          </section>
        </TabsContent>
        <TabsContent value="contracts">
          <section className="core-card comms-card">
            <header><div><h2>Vertragsübersicht</h2><p>Entwurf, Freigabe und Unterschrift zentral verfolgen</p></div><span>{filteredContracts.length} Verträge</span></header>
            <div className="contract-list">
              {filteredContracts.map((item) => <article key={item.id}><div className="contract-icon"><FilePenLine /></div><div className="contract-main"><strong>{item.contractType}</strong><span>{item.studentName} · Klasse {item.licenseClass}</span><small>{item.contractNo} · ab {dateLabel(item.validFrom)}</small></div><div className="contract-value"><strong>{item.amountCents ? (item.amountCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" }) : "ohne Betrag"}</strong><em className={`comms-status status-${item.status}`}>{displayName(item.status)}</em></div><div className="contract-actions">{item.status === "entwurf" && <button disabled={busy} onClick={() => void contractAction(item.id, "send")}><Send size={15} /> Bereitstellen</button>}{item.status === "zur_unterschrift" && <button disabled={busy} onClick={() => void contractAction(item.id, "sign")}><CheckCircle2 size={15} /> Unterschrift bestätigen</button>}{item.status !== "storniert" && item.status !== "unterzeichnet" && <button className="text-danger" disabled={busy} onClick={() => void contractAction(item.id, "cancel")}>Stornieren</button>}</div></article>)}
              {!loading && !filteredContracts.length && <div className="comms-empty"><FilePenLine /><strong>Noch keine Verträge angelegt</strong><span>Legen Sie den ersten Ausbildungsvertrag direkt aus der Fahrschülerakte an.</span></div>}
            </div>
          </section>
        </TabsContent>
      </Tabs>

      {composerOpen && <div className="comms-modal" role="dialog" aria-modal="true" aria-label="Neue Nachricht"><form onSubmit={(e) => { e.preventDefault(); void saveMessage("entwurf"); }}><header><div><span>Kommunikation</span><h2>Neue Nachricht</h2></div><button type="button" onClick={() => setComposerOpen(false)}>×</button></header><div className="comms-form-grid"><label className="full">Fahrschüler<SearchableSelect required value={messageDraft.studentId} onChange={(e) => pickStudent(e.target.value, "message")}><option value="">Bitte auswählen</option>{students.map((student) => <option key={student.id} value={student.id}>{student.lastName}, {student.firstName} · {student.studentNo}</option>)}</SearchableSelect></label><label>Kanal<SearchableSelect value={messageDraft.channel} onChange={(e) => { const channel = e.target.value; const student = students.find((item) => item.id === messageDraft.studentId); setMessageDraft((draft) => ({ ...draft, channel, relatedInvoiceId:"", recipient: channel === "sms" ? student?.phone ?? "" : channel === "portal" ? "Fahrschüler-App" : student?.email ?? "" })); }}><option value="email">E-Mail über Brevo</option><option value="sms">SMS dokumentieren</option><option value="portal">Fahrschüler-App</option></SearchableSelect></label><label>Vorlage<SearchableSelect defaultValue="" onChange={(e) => e.target.value && applyTemplate(Number(e.target.value))}><option value="">Ohne Vorlage</option>{templates.map((item, index) => <option key={item.name} value={index}>{item.name}</option>)}</SearchableSelect></label><label className="full">Empfänger<input value={messageDraft.recipient} onChange={(e) => setMessageDraft({ ...messageDraft, recipient: e.target.value })} /></label>{messageDraft.channel==='email'&&<label className="full">Zugehörige Rechnung (optional)<SearchableSelect value={messageDraft.relatedInvoiceId} onChange={e=>setMessageDraft({...messageDraft,relatedInvoiceId:e.target.value})}><option value="">Keine Rechnungszuordnung</option>{invoiceChoices.filter(b=>b.studentId===messageDraft.studentId&&!['entwurf','storniert'].includes(b.status)).map(b=><option key={b.id} value={b.id}>{b.invoiceNo}</option>)}</SearchableSelect></label>}<label className="full">Betreff<input value={messageDraft.subject} onChange={(e) => setMessageDraft({ ...messageDraft, subject: e.target.value })} /></label><label className="full">Nachricht<textarea required rows={9} value={messageDraft.body} onChange={(e) => setMessageDraft({ ...messageDraft, body: e.target.value })} /></label></div><footer><button type="button" className="secondary-button" onClick={() => setComposerOpen(false)}>Abbrechen</button><button type="submit" className="secondary-button" disabled={busy}>Entwurf speichern</button><button type="button" className="primary-button" disabled={busy} onClick={() => void saveMessage("versendet")}><Send size={16} /> {messageDraft.channel === "email" ? "E-Mail senden" : "Versand dokumentieren"}</button></footer></form></div>}
      {contractOpen && <div className="comms-modal" role="dialog" aria-modal="true" aria-label="Vertrag anlegen"><form onSubmit={(e) => { e.preventDefault(); void saveContract(); }}><header><div><span>Vertragswesen</span><h2>Vertrag anlegen</h2></div><button type="button" onClick={() => setContractOpen(false)}>×</button></header><div className="comms-form-grid"><label className="full">Fahrschüler<SearchableSelect required value={contractDraft.studentId} onChange={(e) => pickStudent(e.target.value, "contract")}><option value="">Bitte auswählen</option>{students.map((student) => <option key={student.id} value={student.id}>{student.lastName}, {student.firstName} · {student.studentNo}</option>)}</SearchableSelect></label><label>Vertragsart<SearchableSelect value={contractDraft.contractType} onChange={(e) => setContractDraft({ ...contractDraft, contractType: e.target.value })}><option>Ausbildungsvertrag</option><option>Vertragsänderung</option><option>Ratenzahlungsvereinbarung</option><option>Kostenübernahme</option></SearchableSelect></label><label>Führerscheinklasse<input value={contractDraft.licenseClass} onChange={(e) => setContractDraft({ ...contractDraft, licenseClass: e.target.value })} /></label><label>Gültig ab<input type="date" value={contractDraft.validFrom} onChange={(e) => setContractDraft({ ...contractDraft, validFrom: e.target.value })} /></label><label>Gültig bis<input type="date" value={contractDraft.validUntil} onChange={(e) => setContractDraft({ ...contractDraft, validUntil: e.target.value })} /></label><label className="full">Vertragswert in Euro<input inputMode="decimal" placeholder="0,00" value={contractDraft.amount} onChange={(e) => setContractDraft({ ...contractDraft, amount: e.target.value })} /></label><label className="full">Interne Notiz<textarea rows={4} value={contractDraft.note} onChange={(e) => setContractDraft({ ...contractDraft, note: e.target.value })} /></label></div><footer><button type="button" className="secondary-button" onClick={() => setContractOpen(false)}>Abbrechen</button><button type="submit" className="primary-button" disabled={busy}><FilePenLine size={16} /> Vertragsentwurf anlegen</button></footer></form></div>}
    </div>
  );
}
