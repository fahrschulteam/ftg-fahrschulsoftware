'use client';
import { useEffect, useState } from 'react';

const deviceGuess = () => { const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent; return /iPhone/i.test(ua) ? 'iPhone' : /iPad/i.test(ua) ? 'iPad' : /Android/i.test(ua) ? 'Android-Handy' : /Windows/i.test(ua) ? 'Windows-PC' : /Mac/i.test(ua) ? 'Mac' : 'Browser'; };
const safeNext = (n: string | null) => n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/anmelden') ? n : '/';

// Anmeldung zur Schülerverwaltung (E-Mail + Passwort). Danach bleibt das Gerät angemeldet.
export default function LoginPage() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [info, setInfo] = useState(''), [forgot, setForgot] = useState(false);
  useEffect(() => { try { const e = localStorage.getItem('ftg-last-email'); if (e) queueMicrotask(() => setEmail(e)); } catch { /* ohne Speicher */ } }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setInfo('');
    try {
      if (forgot) { const r = await fetch('/api/office-auth/reset-request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) }); const j = await r.json() as { message?: string }; setInfo(j.message || 'E-Mail ist unterwegs.'); return; }
      const r = await fetch('/api/office-auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, deviceName: deviceGuess() }) });
      const j = await r.json() as { error?: string }; if (!r.ok) throw Error(j.error || 'Anmeldung fehlgeschlagen.');
      try { localStorage.setItem('ftg-last-email', email.trim()); } catch { /* egal */ }
      window.location.href = safeNext(new URLSearchParams(window.location.search).get('next'));
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  const field = { padding: 12, fontSize: 16, border: '1px solid #cfd3d9', borderRadius: 8, width: '100%', boxSizing: 'border-box' as const };
  return <main style={{ maxWidth: 400, margin: '56px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif', color: '#20242b' }}>
    <style>{'html,body{background:#fff!important}'}</style>
    <img src="/ftg-logo.jpg" alt="Fahrschulteam" style={{ height: 48 }} />
    <h1 style={{ fontSize: 26, margin: '20px 0 4px' }}>Schülerverwaltung</h1>
    <p style={{ margin: '0 0 22px', color: '#5b6270' }}>{forgot ? 'Passwort festlegen oder zurücksetzen' : 'Bitte anmelden. Dieses Gerät bleibt danach angemeldet.'}</p>
    <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
      <label style={{ display: 'grid', gap: 6 }}>E-Mail<input style={field} type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      {!forgot && <label style={{ display: 'grid', gap: 6 }}>Passwort<input style={field} type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>}
      <button type="submit" disabled={busy} style={{ padding: 14, fontSize: 17, fontWeight: 700, color: '#fff', background: '#b51c30', border: 0, borderRadius: 8, cursor: 'pointer' }}>{busy ? 'Bitte warten …' : forgot ? 'Link per E-Mail senden' : 'Anmelden'}</button>
    </form>
    {error && <p role="alert" style={{ color: '#b51c30', marginTop: 14 }}>{error}</p>}
    {info && <p role="status" style={{ marginTop: 14 }}>{info}</p>}
    <p style={{ marginTop: 22 }}><button type="button" onClick={() => { setForgot(!forgot); setError(''); setInfo(''); }} style={{ background: 'none', border: 0, color: '#b51c30', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: 15 }}>{forgot ? 'Zurück zur Anmeldung' : 'Noch kein Passwort oder vergessen?'}</button></p>
  </main>;
}
