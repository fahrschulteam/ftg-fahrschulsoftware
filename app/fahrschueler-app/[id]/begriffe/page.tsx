"use client";
import { use, useEffect, useState } from 'react';
import PracticeVocabulary from '@/components/practice-vocabulary';
import { getExamLanguage } from '@/lib/exam-languages';

export default function VocabularyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [student, setStudent] = useState<{ data?: Record<string, unknown> } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/students/${id}`, { signal: controller.signal }).then(async response => {
      const body = await response.json() as { student?: { data?: Record<string, unknown> }; error?: string };
      if (!response.ok || !body.student) throw new Error(body.error || 'Schülerdaten konnten nicht geladen werden.');
      setStudent(body.student);
    }).catch(reason => { if (reason.name !== 'AbortError') setError(reason.message); });
    return () => controller.abort();
  }, [id]);
  const language = getExamLanguage(student?.data?.examLanguage);
  return <main className="student-app-shell"><header className="student-app-header"><strong>Meine Lernbegriffe</strong></header><section className="student-app-content"><a className="vocabulary-back" href={`/fahrschueler-app/${id}`}>← Zur Fahrschüler-App</a>{error ? <p role="alert">{error}</p> : !student ? <p>Begriffe werden geladen …</p> : language && language.code !== 'de' ? <PracticeVocabulary language={language.code} /> : <><h1>Begriffsbestimmungen</h1><p>Die mehrsprachige Lernansicht erscheint, sobald in deiner Schülerkartei eine andere Prüfungssprache als Deutsch hinterlegt ist.</p><a href="/lernmaterial/Begriffsbestimmungen.pdf">Original-PDF öffnen</a></>}</section></main>;
}
