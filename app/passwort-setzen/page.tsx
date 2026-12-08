'use client';
import { useEffect, useState } from 'react';

// Passwort über den Link aus der E-Mail festlegen; danach ist das Gerät angemeldet.
export default function SetPasswordPage() {
  const [token, setToken] = useState(''), [pw, setPw] = useState(''), [pw2, setPw2] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('token') || ''; queueMicrotask(() => setToken(t)); window.history.replaceState(null, '', '/passwort-setzen'); }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (pw !== pw2) { setError('Die beiden Passwörter stimmen nicht überein.'); return; }
    setBusy(true);
    try { const r = await fetch('/api/office-auth/reset', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, password: pw, deviceName: /Android|iPhone|iPad/i.test(navigator.userAgent) ? 'Handy' : 'Browser' }) }); const j = await r.json() as { error?: string }; if (!r.ok) throw Error(j.error || 'Speichern fehlgeschlagen.'); window.location.href = '/'; }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  const field = { padding: 12, fontSize: 16, border: '1px solid #cfd3d9', borderRadius: 8, width: '100%', boxSizing: 'border-box' as const };
  return <main style={{ maxWidth: 400, margin: '56px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif', color: '#20242b' }}>
    <style>{'html,body{background:#fff!important}'}</style>
    <img src="/ftg-logo.jpg" alt="Fahrschulteam" style={{ height: 48 }} />
    <h1 style={{ fontSize: 24, margin: '20px 0 16px' }}>Passwort festlegen</h1>
    {!token ? <p>Bitte den Link aus der E-Mail öffnen oder auf der <a href="/anmelden">Anmeldeseite</a> einen neuen anfordern.</p> :
    <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
      <label style={{ display: 'grid', gap: 6 }}>Neues Passwort (mind. 10 Zeichen)<input style={field} type="password" autoComplete="new-password" minLength={10} required value={pw} onChange={e => setPw(e.target.value)} /></label>
      <label style={{ display: 'grid', gap: 6 }}>Passwort wiederholen<input style={field} type="password" autoComplete="new-password" minLength={10} required value={pw2} onChange={e => setPw2(e.target.value)} /></label>
      <button type="submit" disabled={busy} style={{ padding: 14, fontSize: 17, fontWeight: 700, color: '#fff', background: '#b51c30', border: 0, borderRadius: 8 }}>{busy ? 'Wird gespeichert …' : 'Passwort speichern und anmelden'}</button>
    </form>}
    {error && <p role="alert" style={{ color: '#b51c30', marginTop: 14 }}>{error}</p>}
  </main>;
}
