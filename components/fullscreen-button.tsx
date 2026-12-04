"use client";
import { useEffect, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';

export default function FullscreenButton() {
  const [active, setActive] = useState(false);
  const [supported, setSupported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setSupported(Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen));
    const update = () => setActive(Boolean(document.fullscreenElement));
    update();
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  async function toggle() {
    setBusy(true); setError('');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setError('Vollbild ist in diesem Browserfenster nicht verfügbar. Öffne die App bei Bedarf in einem eigenen Browserfenster.'); }
    finally { setBusy(false); }
  }
  if (!supported) return null;
  return <span style={{display:'inline-flex',position:'relative'}}>
    <button type="button" className="icon-button core-header-link" title={active ? 'Vollbild beenden (Esc)' : 'Vollbild starten'} aria-label={active ? 'Vollbild beenden' : 'Vollbild starten'} aria-pressed={active} disabled={busy} onClick={() => void toggle()}>
      {active ? <Minimize size={18}/> : <Maximize size={18}/>}
    </button>
    {error && <span role="status" style={{position:'absolute',right:0,top:'100%',width:260,padding:12,background:'#fff',border:'1px solid #dbe1e8',borderRadius:8,boxShadow:'0 4px 16px #0002',fontSize:12,zIndex:100}}>{error}<button type="button" onClick={()=>setError('')} aria-label="Hinweis schließen" style={{marginLeft:8}}>×</button></span>}
  </span>;
}
