"use client";
import {useEffect,useState} from 'react';
type Participant={studentId:string;firstName:string|null;lastName:string|null;studentNo:string|null;booked:number};
export default function RecordedLessonParticipants({appointmentId}:{appointmentId:string}) {
  const [rows,setRows]=useState<Participant[]|null>(null);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setRows(null);setError('');
    fetch(`/api/appointments/${encodeURIComponent(appointmentId)}/attendance`,{signal:controller.signal,cache:'no-store'})
      .then(async response=>{if(!response.ok)throw Error('Teilnehmerliste konnte nicht geladen werden.');return response.json() as Promise<{participants:Participant[]}>;})
      .then(data=>{if(!controller.signal.aborted)setRows(data.participants);})
      .catch(()=>{if(!controller.signal.aborted)setError('Teilnehmerliste konnte nicht geladen werden. Bitte erneut versuchen.');});
    return()=>controller.abort();
  },[appointmentId,retry]);
  return <section className="recorded-participants" aria-label="Gebuchte Schüler">
    <h3>Gebuchte Schüler{rows ? ` (${rows.filter(row=>row.booked).length})` : ''}</h3>
    {error ? <p role="alert">{error} <button className="secondary-button" onClick={()=>setRetry(value=>value+1)}>Erneut laden</button></p> : rows===null ? <p role="status">Teilnehmer werden geladen …</p> : rows.length===0 ? <p>Für diesen Termin sind noch keine durchgeführten Teilnahmen gespeichert.</p> : <ul>
      {rows.map(row=><li key={row.studentId}><span><strong>{row.lastName || row.firstName ? `${row.lastName || ''}, ${row.firstName || ''}` : 'Schüler nicht mehr vorhanden'}</strong><small>{row.studentNo || row.studentId}</small></span><span className={row.booked?'attendance-booked':'attendance-missing'}>{row.booked?'Teilnahme gebucht':'Ausbildungsbuchung fehlt'}</span></li>)}
    </ul>}
  </section>;
}
