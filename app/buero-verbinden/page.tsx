'use client';
import { useEffect, useState } from 'react';

// Handy mit der Schülerverwaltung verbinden (QR-Code vom PC).
export default function OfficeConnectPage() {
  const [code, setCode] = useState(''), [name, setName] = useState('Mein Handy'), [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState(false);
  useEffect(() => { const c = new URLSearchParams(window.location.search).get('code') || ''; const ua = navigator.userAgent; const guess = /iPhone/i.test(ua) ? 'iPhone' : /iPad/i.test(ua) ? 'iPad' : /Android/i.test(ua) ? 'Android-Handy' : 'Mein Gerät'; queueMicrotask(() => { setCode(c); setName(guess); }); }, []);
  async function connect() {
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/office-devices/connect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, name }) });
      const j = await r.json() as { error?: string }; if (!r.ok) throw Error(j.error || 'Verbinden fehlgeschlagen.');
      setDone(true); window.history.replaceState(null, '', '/buero-verbinden'); setTimeout(() => { window.location.href = '/'; }, 1200);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <main style={{ maxWidth: 440, margin: '48px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif' }}>
    <style>{'html,body{background:#fff!important}'}</style>
    <img src="/ftg-logo.jpg" alt="Fahrschulteam" style={{ height: 48 }} />
    <h1 style={{ fontSize: 24, margin: '20px 0 8px' }}>Schülerverwaltung auf diesem Handy</h1>
    {done ? <p role="status"><strong>Verbunden.</strong> Die Schülerverwaltung öffnet sich …</p> : !code ? <p>Bitte den QR-Code am PC unter <strong>Einstellungen → Geräte → „Handy verbinden“</strong> scannen.</p> : <>
      <p>Dieses Handy wird dauerhaft angemeldet. Abmelden geht jederzeit am PC unter Einstellungen → Geräte.</p>
      <label style={{ display: 'grid', gap: 6, margin: '18px 0' }}><span>Name des Geräts</span><input className="form-control" value={name} maxLength={120} onChange={e => setName(e.target.value)} style={{ padding: 12, fontSize: 16, border: '1px solid #ccc', borderRadius: 8 }} /></label>
      <button className="primary-button" disabled={busy || !name.trim()} onClick={() => void connect()} style={{ width: '100%', padding: 14, fontSize: 17 }}>{busy ? 'Wird verbunden …' : 'Handy jetzt verbinden'}</button>
    </>}
    {error && <p role="alert" style={{ color: '#b51c30', marginTop: 16 }}>{error}</p>}
  </main>;
}
