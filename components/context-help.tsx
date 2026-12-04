import {CircleHelp} from 'lucide-react';
import type {ReactNode} from 'react';
export default function ContextHelp({children,label='Hinweise'}:{children:ReactNode;label?:string}){
 return <details className="ftg-context-help"><summary><CircleHelp size={15} aria-hidden="true"/>{label}</summary><div className="ftg-context-help-body">{children}</div></details>;
}
