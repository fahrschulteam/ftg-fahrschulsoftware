"use client";
// Fahrlehrer-App: Solange die Bildschirmtastatur offen ist, erscheint direkt über ihr „Tastatur einklappen“.
// Außerdem klappt ein Tipp neben das Eingabefeld (auf eine freie Fläche) die Tastatur ein.
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

const NO_KEYBOARD = new Set(["checkbox", "radio", "button", "submit", "reset", "range", "color", "file", "date", "time", "datetime-local", "month", "week"]);
function typesText(el: Element | null): el is HTMLElement {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly;
  if (el instanceof HTMLInputElement) return !el.readOnly && el.inputMode !== "none" && !NO_KEYBOARD.has(el.type);
  return el instanceof HTMLElement && el.isContentEditable;
}

export default function KeyboardDismiss() {
  const [shown, setShown] = useState(false), [bottom, setBottom] = useState(12);
  useEffect(() => {
    if (!window.matchMedia?.("(pointer: coarse)").matches) return;
    const vv = window.visualViewport;
    const update = () => {
      const active = typesText(document.activeElement);
      setShown(active);
      if (vv) setBottom(Math.max(12, window.innerHeight - (vv.height + vv.offsetTop) + 10));
    };
    const outside = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!typesText(document.activeElement) || !target) return;
      if (target.closest("input,textarea,select,button,a,label,[role=option],[role=combobox],.ftg-search-menu,.keyboard-dismiss,[contenteditable=true],canvas")) return;
      (document.activeElement as HTMLElement).blur();
    };
    const later = () => setTimeout(update, 60);
    document.addEventListener("focusin", update); document.addEventListener("focusout", later); document.addEventListener("click", later, true);
    document.addEventListener("pointerdown", outside, true);
    vv?.addEventListener("resize", update); vv?.addEventListener("scroll", update);
    return () => { document.removeEventListener("focusin", update); document.removeEventListener("focusout", later); document.removeEventListener("click", later, true); document.removeEventListener("pointerdown", outside, true); vv?.removeEventListener("resize", update); vv?.removeEventListener("scroll", update); };
  }, []);
  if (!shown) return null;
  return <button type="button" className="keyboard-dismiss" style={{ bottom }} onPointerDown={(e) => e.preventDefault()} onClick={() => { (document.activeElement as HTMLElement | null)?.blur(); setShown(false); }}><ChevronDown size={18} /> Tastatur einklappen</button>;
}
