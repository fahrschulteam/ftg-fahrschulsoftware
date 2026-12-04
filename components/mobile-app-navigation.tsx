'use client';
import { useState, type ReactNode } from 'react';
import { Ellipsis, ChevronRight } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';

type Item = { key: string; label: string; icon: ReactNode };
export default function MobileAppNavigation({ active, items, primary, onChange }: {
  active: string; items: Item[]; primary: string[]; onChange: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const main = primary.map(key => items.find(item => item.key === key)).filter((item): item is Item => !!item);
  const more = items.filter(item => !primary.includes(item.key));
  function choose(key: string) { setOpen(false); onChange(key); }
  return <>
    <nav className="ftg-mobile-dock" aria-label="App-Navigation">
      {main.map(item => <button type="button" key={item.key} aria-current={active === item.key ? 'page' : undefined} onClick={() => choose(item.key)}>{item.icon}<span>{item.label}</span></button>)}
      <button type="button" aria-label="Weitere Bereiche" aria-expanded={open} aria-haspopup="dialog" className={more.some(item => item.key === active) ? 'is-selected' : ''} onClick={() => setOpen(true)}><Ellipsis aria-hidden="true"/><span>Mehr</span></button>
    </nav>
    <Sheet open={open} onOpenChange={setOpen}><SheetContent side="bottom" className="ftg-mobile-more"><SheetHeader><SheetTitle>Weitere Bereiche</SheetTitle><SheetDescription className="sr-only">Wähle einen Bereich der App.</SheetDescription></SheetHeader><div className="ftg-mobile-more-list">{more.map(item => <button type="button" key={item.key} aria-current={active === item.key ? 'page' : undefined} onClick={() => choose(item.key)}>{item.icon}<span>{item.label}</span><ChevronRight aria-hidden="true"/></button>)}</div></SheetContent></Sheet>
  </>;
}
