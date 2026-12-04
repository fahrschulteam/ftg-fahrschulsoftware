'use client';
import {useEffect,useState} from 'react';
export default function StudentAccess() {
  const [token,setToken]=useState('');const [ready,setReady]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  useEffect(()=>{const receive=()=>{setToken(window.location.hash.slice(1));window.history.replaceState(null,'','/zugang');setReady(true);};receive();window.addEventListener('hashchange',receive);return()=>window.removeEventListener('hashchange',receive);},[]);
  async function activate(){setBusy(true);setError('');try{const r=await fetch('/api/portal/redeem',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:token})});const j=await r.json() as {error?:string};if(!r.ok)throw Error(j.error);window.location.replace('/schueler');}catch(e){setError((e as Error).message);setBusy(false);}}
  return <main className="student-app-shell"><section className="portal-access-card"><h1>Deine Fahrschüler-App</h1>{!ready?<p>Zugang wird vorbereitet …</p>:token?<><p>Aktiviere deinen persönlichen Zugang auf diesem Gerät. Du brauchst kein ChatGPT-Konto und kein Passwort.</p><button className="primary-button" disabled={busy} onClick={activate}>{busy?'Wird aktiviert …':'Zugang aktivieren'}</button><p>Bitte verwende dafür dein eigenes Handy.</p></>:<><p>Öffne bitte den persönlichen Link aus deiner Einladung oder scanne den QR-Code. Falls du bereits angemeldet bist, kannst du direkt zur App.</p><a className="primary-button" href="/schueler">Zur Fahrschüler-App</a><p>Ein neuer Einladungslink ist beim Büro erhältlich.</p></>}{error&&<p role="alert">{error}</p>}</section></main>;
}


