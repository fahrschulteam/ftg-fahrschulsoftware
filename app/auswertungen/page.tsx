"use client";
import {useEffect} from 'react';
import ReportCatalog from '@/components/report-catalog';
export default function ReportsHome(){useEffect(()=>{if(new URLSearchParams(location.search).get('kind')==='debts')location.replace('/auswertungen/uebersicht?kind=debts')},[]);return <main className="office-reports-page"><nav className="office-reports-top"><a className="secondary-button" href="/">Zur Verwaltung</a></nav><ReportCatalog/></main>}
