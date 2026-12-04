"use client";
import {driverOfflineFetch} from "@/lib/driver-offline";
import {useEffect,useState} from "react";
import type {classProgress} from "@/lib/class-training";
type Training=ReturnType<typeof classProgress>&{licenseClass:string};
const rows=[["practice","requiredPractice","Grundausbildung"],["overland","requiredOverland","Überland"],["autobahn","requiredAutobahn","Autobahn"],["night","requiredNight","Dunkelheit"]] as const;
const number=(n:number)=>n.toLocaleString("de-DE",{maximumFractionDigits:2});
export default function PracticeProgress({studentId,licenseClass}:{studentId:string;licenseClass:string}) {
 const [training,setTraining]=useState<Training[]|null>(null),[error,setError]=useState("");
 useEffect(()=>{let active=true;const token=localStorage.getItem("ftg-mobile-device-token")||"";driverOfflineFetch(`/api/mobile/driver?path=${encodeURIComponent(`/api/students/${encodeURIComponent(studentId)}/mobile-summary`)}`,{headers:{authorization:`Bearer ${token}`}}).then(async r=>{const j=await r.json() as {training:Training[];error?:string};if(!r.ok)throw Error(j.error||"Ausbildungsstand nicht verfügbar.");if(active)setTraining(j.training)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[studentId]);
 const selected=training?.find(t=>t.licenseClass===licenseClass);
 return <section className="draft-practice-progress" aria-live="polite"><h3>Praxisstand · Klasse {licenseClass}</h3>{error?<p role="alert">{error}</p>:!training?<p>Ausbildungsstand wird geladen …</p>:!selected?<p>Für diese Klasse liegt kein Ausbildungsstand vor.</p>:<><dl>{rows.map(([actual,required,label])=><div key={actual}><dt>{label}</dt><dd>{number(selected[actual])} / {selected.required[required]===null?"individuell":number(selected.required[required]!)}</dd></div>)}</dl><small>Erfasst / Soll · Einheiten à 45 Minuten</small></>}</section>;
}
