"use client";
import { useEffect, useRef } from "react";
export const currentPrintDate = () => new Date().toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" });
export default function PrintDate() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { const update = () => { if (ref.current) ref.current.textContent = currentPrintDate(); }; update(); window.addEventListener("beforeprint", update); return () => window.removeEventListener("beforeprint", update); }, []);
  return <span ref={ref} data-print-date="true" contentEditable={false} suppressHydrationWarning>{currentPrintDate()}</span>;
}
