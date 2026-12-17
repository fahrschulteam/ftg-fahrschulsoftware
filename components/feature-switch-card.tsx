"use client";
import type { ReactNode } from "react";
import { Switch } from "@/components/ui/switch";

// Einheitliche Funktionskarte für Einstellungen: Symbol, Titel, Schalter oben rechts, Kurztext, Stichpunkte, Status.
export function FeatureSwitchGrid({ title, subtitle, children }: { title?: string; subtitle?: string; children: ReactNode }) {
  return <div className="feature-switch-block">{title && <div className="feature-switch-heading"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>}<div className="feature-switch-grid">{children}</div></div>;
}

export default function FeatureSwitchCard({ icon, title, where, on, onChange, disabled, text, points, children, statusOn = "Eingeschaltet", statusOff = "Ausgeschaltet" }: {
  icon: ReactNode; title: string; where?: string; on?: boolean | null; onChange?: (value: boolean) => void; disabled?: boolean;
  text?: ReactNode; points?: string[]; children?: ReactNode; statusOn?: string; statusOff?: string;
}) {
  const hasSwitch = Boolean(onChange);
  const active = hasSwitch ? Boolean(on) : true;
  return <section className={`core-card feature-switch-card${active ? " is-on" : ""}`}>
    <header><span className="feature-switch-icon">{icon}</span><div><h2>{title}</h2>{where && <p>{where}</p>}</div>{hasSwitch && <Switch checked={Boolean(on)} disabled={disabled || on === null || on === undefined} onCheckedChange={onChange} aria-label={`${title} ein- oder ausschalten`} />}</header>
    {text && <div className="feature-switch-text">{text}</div>}
    {points?.length ? <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul> : null}
    {children}
    {hasSwitch && <footer>{on === null || on === undefined ? "Wird geladen …" : on ? statusOn : statusOff}</footer>}
  </section>;
}
