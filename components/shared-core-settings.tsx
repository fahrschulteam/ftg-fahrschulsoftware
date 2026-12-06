'use client';
import {useState} from 'react';
import { Database,Building2,BusFront,ReceiptText,UsersRound} from 'lucide-react';
import CompleteVehicleStock from './complete-vehicle-stock';
import MasterDataPreview from './master-data-preview';
import './shared-core-settings.css';

export default function SharedCoreSettings({onOpenTeam,onOpenFleet}:{onOpenTeam:()=>void;onOpenFleet:()=>void}){
  const [showReview,setShowReview]=useState(false);
  return <div className="core-content shared-core-settings"><header className="settings-section-heading"><div className="settings-section-icon"><Database size={20}/></div><div className="settings-section-copy"><span>Stammdaten</span><h2>Gemeinsame Stammdaten</h2></div></header>
    <section className="core-card">

      <div className="shared-core-areas">
        <article className="shared-core-area">
          <span className="settings-icon"><Building2 size={18} aria-hidden="true"/></span>
          <div><h3>Firmenangaben und Standorte</h3><p>Gemeinsame Angaben für beide Apps.</p></div>
          <a className="secondary-button" href="/shared-core/index.html">Firmenangaben und Standorte öffnen</a>
        </article>
        <article className="shared-core-area">
          <span className="settings-icon"><ReceiptText size={18} aria-hidden="true"/></span>
          <div><h3>Preislisten</h3><p>Preisstände an einer Stelle pflegen.</p></div>
          <a className="secondary-button" href="/shared-core/prices.html">Preislisten öffnen</a>
        </article>
        <article className="shared-core-area">
          <span className="settings-icon"><UsersRound size={18} aria-hidden="true"/></span>
          <div><h3>Personal</h3></div>
          <button type="button" className="secondary-button" onClick={onOpenTeam}>FTG-Personal öffnen</button>
        </article>
        <article className="shared-core-area">
          <span className="settings-icon"><BusFront size={18} aria-hidden="true"/></span>
          <div><h3>Fuhrpark</h3></div>
          <button type="button" className="secondary-button" onClick={onOpenFleet}>FTG-Fuhrpark öffnen</button>
        </article>
      </div>
    </section>
    <CompleteVehicleStock/>
    <details className="core-card" onToggle={event=>setShowReview(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">Personal, Fuhrpark und Standorte abgleichen</summary>
      {showReview&&<MasterDataPreview/>}
    </details>
  </div>;
}
