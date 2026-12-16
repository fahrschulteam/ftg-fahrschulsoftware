"use client";

import InstallmentAgreementDocument, {type Agreement} from '@/components/installment-agreement-document';
import { ArrowLeft, Printer } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

const euro = (value: number) => (value / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const date = (value: string) => value ? new Date(`${value}T12:00:00`).toLocaleDateString("de-DE") : "—";

export default function InstallmentAgreementPrintPage() {
  const params = useParams<{ id: string }>();
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/installments")
      .then((response) => response.json() as Promise<{ agreements?: Agreement[] }>)
      .then((result: { agreements?: Agreement[] }) => setAgreement(result.agreements?.find((item) => item.id === params.id) || null))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) return <main className="agreement-loading">Ratenvereinbarung wird geladen …</main>;
  if (!agreement) return <main className="agreement-loading">Die Ratenvereinbarung wurde nicht gefunden.</main>;

  return <main className="installment-agreement-page">
    <div className="agreement-actions no-print"><a href="/?bereich=finanzen&ansicht=installments"><ArrowLeft size={17} /> Zurück zur Verwaltung</a><span>A4 · Arial · Vertrag mit Unterschriften am Ende (bei Mithaftung ggf. 2 Seiten), Ratenplan als Anlage. Druckmaßstab 100 %, Browser-Kopf-/Fußzeilen aus.</span><button onClick={() => window.print()}><Printer size={17} /> Drucken / als PDF sichern</button></div>
    <InstallmentAgreementDocument agreement={agreement}/>
  </main>;
}
