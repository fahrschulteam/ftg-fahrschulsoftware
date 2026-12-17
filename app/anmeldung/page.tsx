"use client";
import SearchableSelect from '@/components/searchable-select';

import { RegistrationDetails } from "@/components/registration-details";
import { registrationErrors } from "@/lib/registration-fields";
import { useEffect, useState } from "react";
import { defaultInstallmentTerms, type InstallmentTerms } from "@/lib/installment-terms";
import { ArrowLeft, CheckCircle2, LockKeyhole, Send } from "lucide-react";

const branches = ["Darme · Hauptstelle", "Bramsche (Lingen)", "Emsbüren", "Dalum", "Lingen-City"];
const classes = ["B", "B197", "B78", "B196", "BE", "B96", "AM", "A1", "A2", "A", "C1", "C1E", "C", "CE", "D1", "D1E", "D", "DE", "L", "T"];
// Erklärungen der Schlüsselzahlen (SZ) für das Info-Symbol in der Klassenauswahl.
const classHints: Record<string, string> = {
  B197: "Schlüsselzahl 197: Du machst die Prüfung auf einem Automatik-Fahrzeug und darfst danach trotzdem auch Schaltwagen fahren. Dafür sind mindestens 10 Fahrstunden auf einem Schaltwagen und eine 15-minütige Testfahrt in der Fahrschule nötig.",
  B78: "Schlüsselzahl 78: Ausbildung und Prüfung nur mit Automatik. Du darfst danach nur Fahrzeuge ohne Kupplungspedal fahren.",
  B196: "Schlüsselzahl 196: Mit Klasse B zusätzlich Leichtkrafträder bis 125 cm³ und 11 kW fahren. Voraussetzung: mindestens 25 Jahre alt und Klasse B seit mindestens 5 Jahren. Schulung mit 4 Theorie- und 5 Praxisdoppelstunden, keine Prüfung.",
  B96: "Schlüsselzahl 96: Mit Klasse B Anhänger-Gespanne bis 4.250 kg Gesamtmasse fahren. Nur Schulung (2,5 Stunden Theorie, 3,5 Stunden Praxis), keine Prüfung.",
};

export default function RegistrationPage() {
  const [form, setForm] = useState({ firstName: "", lastName: "", birthDate: "", email: "", phone: "", street: "", houseNo: "", postalCode: "", city: "", branch: branches[0], licenseClasses: ["B"], preferredContact: "Telefon", guardianName: "", note: "", bindingConsent: false, privacyConsent: false, contactConsent: false });
  const [extra,setExtra]=useState<Record<string,unknown>>({examLanguage:"Deutsch",payerType:"selbstzahler",paymentModel:"Rechnung",invoiceDelivery:"E-Mail",learningAppScope:"Lernzugang für die vereinbarten Fahrerlaubnisklassen"});
  const [terms, setTerms] = useState<InstallmentTerms>(defaultInstallmentTerms);
  useEffect(() => { fetch("/api/public-registration", { cache: "no-store" }).then((r) => r.json() as Promise<{ installmentTerms?: InstallmentTerms }>).then((r) => { if (r.installmentTerms) setTerms(r.installmentTerms); }).catch(() => undefined); }, []);
  const [saving, setSaving] = useState(false); const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (key: string, value: string | boolean | string[]) => setForm({ ...form, [key]: value });

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setResult(null);
    const { firstName, lastName, birthDate, email, phone, branch, licenseClasses, ...data } = form;
    const errors=registrationErrors({...data,...extra},licenseClasses,birthDate,terms);if(errors.length){setSaving(false);setResult({ok:false,text:errors.join(' ')});return;}
    try { const response = await fetch("/api/public-registration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firstName, lastName, birthDate, email, phone, branch, licenseClass: licenseClasses[0], source: "Website", data: { ...data, ...extra, registrationFormVersion:2, licenseClasses } }) });
    const body = await response.json() as { referenceNo?: string; error?: string }; setSaving(false);
    if (response.ok) setResult({ ok: true, text: `Vielen Dank. Deine verbindliche Anmeldung ist unter ${body.referenceNo} eingegangen und wird vom Büro geprüft.` });
    else setResult({ ok: false, text: body.error ?? "Die Anmeldung konnte nicht gesendet werden." });
    }catch{setResult({ok:false,text:"Die Übertragung ist fehlgeschlagen. Deine Eingaben bleiben erhalten. Bitte erneut versuchen."});}finally{setSaving(false);}
  }

  if (result?.ok) return <main className="registration-public"><section className="registration-success"><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><div><CheckCircle2 size={38} /><h1>Verbindliche Anmeldung eingegangen</h1><p>{result.text}</p><a className="primary-button" href="https://www.fahrschulteam.info/">Zur FTG-Website</a></div></section></main>;

  return <main className="registration-public"><header><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><a href="https://www.fahrschulteam.info/"><ArrowLeft size={17} /> Zur FTG-Website</a></header><section className="registration-intro"><p>Verbindliche Online-Anmeldung</p><h1>Zur Fahrausbildung anmelden</h1><a href="/forms/FTG-Anmeldeformular.pdf" target="_blank" rel="noreferrer">Anmeldeformular für die Präsenzanmeldung herunterladen (ausfüllbares PDF)</a><span>Mit dem Absenden meldest du dich verbindlich für die ausgewählten Fahrerlaubnisklassen an. Das Fahrschulbüro prüft deine Angaben und bestätigt anschließend die Aufnahme.</span></section><form className="registration-form" onSubmit={submit}>
    <FormBlock title="Persönliche Daten"><div className="public-form-grid"><Field label="Vorname *" value={form.firstName} set={(v) => set("firstName", v)} required /><Field label="Nachname *" value={form.lastName} set={(v) => set("lastName", v)} required /><Field label="Geburtsdatum *" required type="date" value={form.birthDate} set={(v) => set("birthDate", v)} /><Field label="Telefon *" value={form.phone} set={(v) => set("phone", v)} /><Field label="E-Mail" type="email" value={form.email} set={(v) => set("email", v)} /><Select label="Bevorzugter Kontakt" value={form.preferredContact} options={["Telefon", "E-Mail", "WhatsApp"]} set={(v) => set("preferredContact", v)} /></div></FormBlock>
    <FormBlock title="Anschrift"><div className="public-form-grid"><Field label="Straße" value={form.street} set={(v) => set("street", v)} /><Field label="Hausnummer" value={form.houseNo} set={(v) => set("houseNo", v)} /><Field label="Postleitzahl" value={form.postalCode} set={(v) => set("postalCode", v)} /><Field label="Ort" value={form.city} set={(v) => set("city", v)} /></div></FormBlock>
    <FormBlock title="Ausbildungswunsch"><div className="public-form-grid"><LicenseClassPicker values={form.licenseClasses} set={(values) => set("licenseClasses", values)} /><Select label="Bevorzugter Standort *" value={form.branch} options={branches} set={(v) => set("branch", v)} /></div><label className="field-label mt-4">Bemerkung oder Rückrufwunsch<textarea className="form-control min-h-28 py-3" value={form.note} onChange={(e) => set("note", e.target.value)} /></label></FormBlock>
    <RegistrationDetails terms={terms} data={extra} classes={form.licenseClasses} birthDate={form.birthDate} onChange={(key,value)=>setExtra(current=>({...current,[key]:value}))}/>
    <FormBlock title="Verbindliche Anmeldung und Datenschutz"><label className="public-check public-check-binding"><input type="checkbox" checked={form.bindingConsent} onChange={(e) => set("bindingConsent", e.target.checked)} required /><span>Ich melde mich verbindlich für die oben ausgewählten Fahrerlaubnisklassen an und bestätige, dass meine Angaben vollständig und richtig sind. *</span></label><label className="public-check"><input type="checkbox" checked={form.privacyConsent} onChange={(e) => set("privacyConsent", e.target.checked)} required /><span>Ich habe die Datenschutzinformation gelesen und stimme der Verarbeitung meiner Angaben zur Bearbeitung der Anmeldung zu. *</span></label><label className="public-check"><input type="checkbox" checked={form.contactConsent} onChange={(e) => set("contactConsent", e.target.checked)} /><span>Ich darf telefonisch, per E-Mail oder über den ausgewählten Kontaktweg zur Ausbildung kontaktiert werden.</span></label></FormBlock>
    {result && <div className="core-message core-message-error">{result.text}</div>}<button className="primary-button public-submit" disabled={saving || !form.bindingConsent || !form.privacyConsent || !form.firstName || !form.lastName || !form.licenseClasses.length || (!form.phone && !form.email)}><Send size={17} />{saving ? "Anmeldung wird gesendet …" : "Verbindlich anmelden"}</button>
  </form></main>;
}

function FormBlock({ title, children }: { title: string; children: React.ReactNode }) { return <section><h2>{title}</h2>{children}</section>; }
function Field({ label, value, set, type = "text", required, wide }: { label: string; value: string; set: (v: string) => void; type?: string; required?: boolean; wide?: boolean }) { return <label className={`field-label ${wide ? "field-wide" : ""}`}>{label}<input className="form-control" value={value} type={type} required={required} onChange={(e) => set(e.target.value)} /></label>; }
function Select({ label, value, options, set }: { label: string; value: string; options: string[]; set: (v: string) => void }) { return <label className="field-label">{label}<SearchableSelect className="form-control" value={value} onChange={(e) => set(e.target.value)}>{options.map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label>; }
function LicenseClassPicker({ values, set }: { values: string[]; set: (values: string[]) => void }) {
  function toggle(value: string) {
    set(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  }
  return <fieldset className="license-class-picker field-wide"><legend>Fahrerlaubnisklassen *</legend><p>Eine oder mehrere Klassen auswählen.</p><div>{classes.map((item) => <label key={item} className={values.includes(item) ? "selected" : ""}><input type="checkbox" checked={values.includes(item)} onChange={() => toggle(item)} /><span>{item}</span>{classHints[item]&&<span className="field-info" tabIndex={0} role="note" aria-label={classHints[item]} onClick={e=>{e.preventDefault();e.stopPropagation();}}>i<span className="field-info-text">{classHints[item]}</span></span>}</label>)}</div></fieldset>;
}
