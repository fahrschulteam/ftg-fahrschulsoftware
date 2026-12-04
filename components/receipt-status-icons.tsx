'use client';
import {useEffect,useState} from 'react';
import {CheckCircle2,Clock3,FolderCheck,FolderClock,LockKeyhole,Shredder,ShieldAlert} from 'lucide-react';
import styles from './receipt-status-icons.module.css';
export default function ReceiptStatusIcons({checked,datevAt,scan,interactive=true}:{checked:boolean;datevAt?:string|null;scan?:{state:string;at:string|null};interactive?:boolean}){
 const [hint,setHint]=useState('');
 useEffect(()=>setHint(''),[checked,datevAt,scan?.state,scan?.at]);
 const date=datevAt?new Date(datevAt).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'';
 const items=[{label:checked?'Durch die Verwaltung geprüft':'Prüfung noch offen',ok:checked,Icon:checked?CheckCircle2:Clock3},{label:datevAt?`Übernahme in DATEV manuell bestätigt am ${date}. Dieser Haken allein erlaubt keine Papiervernichtung.`:'Übernahme in DATEV noch nicht bestätigt',ok:!!datevAt,Icon:datevAt?FolderCheck:FolderClock,LockKeyhole,Shredder,ShieldAlert},{label:scan?.state==='destroyed'?'Papiervernichtung wurde dokumentiert':scan?.state==='released'?'Papierfreigabe nach dokumentiertem Scanverfahren liegt vor':scan?.state==='blocked'?'Papierfreigabe gesperrt – Original aufbewahren': 'Papieroriginal aufbewahren – keine gültige Papierfreigabe',ok:scan?.state==='released'||scan?.state==='destroyed',Icon:scan?.state==='released'||scan?.state==='destroyed'?Shredder:scan?.state==='blocked'?ShieldAlert:LockKeyhole}];
 return <span className={styles.wrap}>{items.map(({label,ok,Icon})=>interactive?<button key={label} type="button" className={styles.icon+(ok?' '+styles.ok:'')} title={label} aria-label={label} onClick={e=>{e.preventDefault();e.stopPropagation();setHint(hint===label?'':label);}}><Icon size={18}/></button>:<span key={label} className={styles.icon+(ok?' '+styles.ok:'')} role="img" title={label} aria-label={label}><Icon size={18}/></span>)}{hint&&<span className={styles.hint} role="status">{hint}</span>}</span>;
}
