"use client";
import SearchableSelect from '@/components/searchable-select';

import { useEffect, useRef, useState } from 'react';
import { BookOpenCheck, Volume2, Square, FileText } from 'lucide-react';
import { getExamLanguage, type ExamLanguage } from '@/lib/exam-languages';
import terms from '@/lib/practice-terms.json';
import { practiceTranslations } from '@/lib/practice-translations';

const categories = ['Orientierung während der Fahrt', 'Fahrmanöver', 'Sicherheitskontrolle', 'Fahrzeugbegriffe', 'Fahrtechnischer Abschluss', 'Abschluss der Prüfung'];

export function VocabularyLink({ studentId, language }: { studentId: string; language: unknown }) {
  const selected = getExamLanguage(language);
  if (!selected || selected.code === 'de') return null;
  return <a className="vocabulary-launch" href={`/fahrschueler-app/${studentId}/begriffe`}><BookOpenCheck aria-hidden="true" /><span><strong>Begriffsbestimmungen</strong><small>108 Begriffe für die Praxis · Deutsch / {selected.native}</small><span>Anhören und lernen →</span></span></a>;
}

export default function PracticeVocabulary({ language }: { language: ExamLanguage }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState('');
  const [message, setMessage] = useState('');
  const [slow, setSlow] = useState(false);
  const sequence = useRef(0);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const selected = getExamLanguage(language)!;
  useEffect(() => {
    const available = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    setSupported(available);
    if (!available) return;
    const synth = window.speechSynthesis;
    const refresh = () => setVoices(synth.getVoices());
    refresh(); synth.addEventListener('voiceschanged', refresh);
    const stopWhenHidden = () => { if (document.hidden) { sequence.current++; synth.cancel(); setPlaying(''); } };
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => { sequence.current++; synth.cancel(); synth.removeEventListener('voiceschanged', refresh); document.removeEventListener('visibilitychange', stopWhenHidden); };
  }, []);
  function stop() { sequence.current++; window.speechSynthesis?.cancel(); setPlaying(''); utterance.current = null; }
  function speak(text: string, code: string, key: string) {
    stop(); setMessage('');
    if (!supported) return;
    const voice = window.speechSynthesis.getVoices().find(item => item.lang.toLowerCase().split(/[-_]/)[0] === code);
    if (!voice) { setMessage('Für diese Sprache ist auf deinem Gerät keine Stimme verfügbar. Du kannst in den Geräteeinstellungen eine passende Sprachstimme hinzufügen.'); return; }
    const token = sequence.current;
    const speech = new SpeechSynthesisUtterance(text);
    utterance.current = speech; speech.voice = voice; speech.lang = voice.lang; speech.rate = slow ? 0.7 : 0.95;
    speech.onend = () => { if (sequence.current === token) { setPlaying(''); utterance.current = null; } };
    speech.onerror = event => { if (sequence.current === token) { setPlaying(''); if (event.error !== 'canceled' && event.error !== 'interrupted') setMessage('Die Sprachausgabe konnte nicht gestartet werden. Bitte prüfe die Sprachstimmen und Lautstärke deines Geräts.'); } };
    setPlaying(key); window.speechSynthesis.speak(speech);
  }
  const normalized = query.trim().toLocaleLowerCase();
  const matches = terms.map((term, index) => ({ ...term, translation: practiceTranslations[language]?.[index] || '' })).filter(term => (!category || term.id.startsWith(category + '.')) && (!normalized || `${term.id} ${term.de} ${term.translation}`.toLocaleLowerCase().includes(normalized)));
  const missingVoice = supported && ['de', language].filter(code => !voices.some(voice => voice.lang.toLowerCase().split(/[-_]/)[0] === code));
  return <div className="vocabulary">
    <header className="student-app-page-title"><h1>Begriffsbestimmungen</h1></header>
    <section className="vocabulary-tools">
      <p>Deutsch / <span lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>{selected.native}</span> · Übersetzungen als Lernhilfe</p>
      <div className="vocabulary-actions"><a href="/lernmaterial/Begriffsbestimmungen.pdf" target="_blank" rel="noreferrer"><FileText aria-hidden="true" /> Original-PDF öffnen</a><a href="/lernmaterial/Begriffsbestimmungen.pdf" download>PDF herunterladen</a></div>
      <label>Begriff suchen<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Deutsch oder Übersetzung" /></label>
      <label>Themenbereich<SearchableSelect value={category} onChange={event => setCategory(event.target.value)}><option value="">Alle Themen</option>{categories.map((name, i) => <option key={name} value={i + 1}>{i + 1}. {name}</option>)}</SearchableSelect></label>
      <div className="vocabulary-actions"><label className="vocabulary-slow"><input type="checkbox" checked={slow} onChange={event => setSlow(event.target.checked)} /> Langsam vorlesen</label>{playing && <button onClick={stop}><Square aria-hidden="true" /> Vorlesen stoppen</button>}</div>
      {supported === false && <p>Dein Browser unterstützt keine Sprachausgabe. Alle Begriffe und Übersetzungen kannst du hier lesen.</p>}
      {missingVoice && missingVoice.length > 0 && <p className="vocabulary-note">Stimme noch nicht verfügbar: {missingVoice.map(code => getExamLanguage(code)?.label).join(', ')}. Die verfügbaren Stimmen hängen von deinem Gerät ab.</p>}
      <p role="status" aria-live="polite">{message || `${matches.length} von ${terms.length} Begriffen`}</p>
    </section>
    {categories.map((name, i) => { const group = matches.filter(term => term.id.startsWith(`${i + 1}.`)); return group.length ? <section className="vocabulary-group" key={name}><h2>{i + 1}. {name}</h2><div className="vocabulary-grid">{group.map(term => <article className="vocabulary-term" key={term.id}><small>{term.id}</small><p lang="de"><strong>{term.de}</strong></p><p lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>{term.translation}</p><div className="vocabulary-actions"><button disabled={!supported} aria-label={`Deutsch vorlesen: ${term.de}`} aria-pressed={playing === term.id + 'de'} onClick={() => speak(term.de, 'de', term.id + 'de')}><Volume2 aria-hidden="true" /> Deutsch</button><button disabled={!supported} aria-label={`Übersetzung vorlesen: ${term.translation}`} aria-pressed={playing === term.id + language} onClick={() => speak(term.translation, language, term.id + language)}><Volume2 aria-hidden="true" /><span lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>{selected.native}</span></button></div></article>)}</div></section> : null; })}
    {!matches.length && <p>Kein passender Begriff. Versuche einen anderen Suchbegriff oder Themenbereich.</p>}
  </div>;
}
