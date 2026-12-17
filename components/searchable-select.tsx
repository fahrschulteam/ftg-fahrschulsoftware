"use client";
import {forwardRef,useCallback,useEffect,useId,useLayoutEffect,useRef,useState,type SelectHTMLAttributes} from 'react';
import {matchingOptions,type SelectionOption} from '@/lib/selection-search';

// Keep the actual select as the form control. Its real change event preserves
// existing controlled/uncontrolled handlers, option values and form submission.
const SearchableSelect=forwardRef<HTMLSelectElement,SelectHTMLAttributes<HTMLSelectElement>>(function SearchableSelect(props,forwardedRef){
 const {children,className,style,id,onInvalid,...nativeProps}=props;
 const native=useRef<HTMLSelectElement|null>(null),input=useRef<HTMLInputElement>(null),menu=useRef<HTMLDivElement>(null),root=useRef<HTMLSpanElement>(null),uid=useId();
 const [options,setOptions]=useState<SelectionOption[]>([]),[selected,setSelected]=useState(''),[label,setLabel]=useState(props['aria-label']||'Auswahl durchsuchen'),[query,setQuery]=useState(''),[open,setOpen]=useState(false),[active,setActive]=useState(-1),[invalid,setInvalid]=useState(false),[touch,setTouch]=useState(false),[typing,setTyping]=useState(false);
 // Auf Handy/Tablet öffnet eine Auswahl keine Tastatur; bei langen Listen gibt es oben „Suchen“ zum Eintippen.
 useEffect(()=>{if(typeof window!=='undefined'&&window.matchMedia)setTouch(window.matchMedia('(pointer: coarse)').matches)},[]);
 const multiple=!!props.multiple||Number(props.size)>1;
 const sync=useCallback(()=>{const select=native.current;if(!select)return;
  setOptions(Array.from(select.options).map(option=>({value:option.value,label:option.label||option.text,disabled:option.disabled||(option.parentElement instanceof HTMLOptGroupElement&&option.parentElement.disabled),group:option.parentElement instanceof HTMLOptGroupElement?option.parentElement.label:undefined})));
  setSelected(select.selectedOptions[0]?.label||'');
  if(props['aria-label'])setLabel(props['aria-label']);else {const outer=root.current?.closest('label') || (id ? Array.from(document.querySelectorAll('label')).find(item=>item.htmlFor===id) : undefined);if(outer){const clone=outer.cloneNode(true) as HTMLElement;clone.querySelectorAll('.ftg-search-select,select,input,textarea,button,small').forEach(n=>n.remove());const text=clone.textContent?.replace(/\s+/g,' ').trim();if(text)setLabel(text);}}
 },[props['aria-label'],id]);
 useLayoutEffect(()=>{sync()},[children,props.value,props.defaultValue,props.disabled,sync]);
 useEffect(()=>{const form=native.current?.form;if(!form)return;const reset=()=>queueMicrotask(()=>{setOpen(false);setQuery('');setInvalid(false);sync()});form.addEventListener('reset',reset);return()=>form.removeEventListener('reset',reset)},[sync]);
 const matches=matchingOptions(options,query),visible=matches.slice(0,100),listId='ftg-options-'+uid;
 function close(){setOpen(false);setQuery('');setActive(-1);setTyping(false);sync()}
 function startTyping(){setTyping(true);requestAnimationFrame(()=>input.current?.focus())}
 function begin(){if(props.disabled)return;sync();setQuery('');setActive(-1);setOpen(true)}
 function choose(index:number){const option=visible[index],select=native.current;if(!option||option.disabled||!select)return;
  const setter=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value')?.set;
  setter?.call(select,option.value);select.dispatchEvent(new Event('change',{bubbles:true}));
  setInvalid(false);setSelected(select.selectedOptions[0]?.label||'');setOpen(false);setQuery('');setActive(-1);setTyping(false);if(touch)input.current?.blur();
  queueMicrotask(sync);
 }
 useLayoutEffect(()=>{if(!open)return;const panel=menu.current;if(!panel)return;
  const position=()=>{const rect=input.current?.getBoundingClientRect();if(!rect)return;const below=window.innerHeight-rect.bottom,above=rect.top;const upward=below<220&&above>below;panel.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-rect.width-8))+'px';panel.style.width=Math.min(rect.width,window.innerWidth-16)+'px';panel.style.maxHeight=Math.max(100,Math.min(340,(upward?above:below)-12))+'px';panel.style.top=upward?'auto':rect.bottom+5+'px';panel.style.bottom=upward?window.innerHeight-rect.top+5+'px':'auto';};
  position();if(typeof panel.showPopover==='function'&&!panel.matches(':popover-open'))panel.showPopover();
  const dismiss=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))close()};
  document.addEventListener('pointerdown',dismiss);window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
  return()=>{document.removeEventListener('pointerdown',dismiss);window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);if(typeof panel.hidePopover==='function'&&panel.matches(':popover-open'))panel.hidePopover()};
 },[open]);
 useEffect(()=>{if(active>=0)menu.current?.querySelector('[data-active="true"]')?.scrollIntoView({block:'nearest'})},[active]);
 const ref=(node:HTMLSelectElement|null)=>{native.current=node;if(typeof forwardedRef==='function')forwardedRef(node);else if(forwardedRef)forwardedRef.current=node};
 if(multiple)return <select {...props} ref={ref}/>;
 return <span ref={root} className={'ftg-search-select'+(props.disabled?' is-disabled':'')} style={style} data-value={props.value!==undefined?String(props.value):undefined}>
  <input ref={input} id={id} className={'form-control ftg-search-input '+(className||'')} type="text" role="combobox" aria-label={label} aria-expanded={open} aria-controls={open?listId:undefined} aria-autocomplete="list" aria-activedescendant={open&&active>=0?listId+'-'+active:undefined} aria-describedby={[props['aria-describedby'],invalid?uid+'-error':null].filter(Boolean).join(' ')||undefined} aria-required={props.required} aria-invalid={invalid||props['aria-invalid']} disabled={props.disabled} autoFocus={props.autoFocus} autoComplete="off" spellCheck={false} readOnly={touch&&!typing} inputMode={touch&&!typing?'none':undefined} value={open&&(!touch||typing)?query:selected} placeholder={open&&(!touch||typing)?'Tippen zum Eingrenzen …':'Bitte auswählen'} title={props.title} onFocus={()=>{if(!touch)begin()}} onClick={()=>{if(!open)begin()}} onChange={e=>{setQuery(e.target.value);setActive(-1);setOpen(true)}} onBlur={e=>{if(!root.current?.contains(e.relatedTarget as Node))close()}} onKeyDown={e=>{
   if(e.nativeEvent.isComposing)return;
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
   else if(e.key==='Tab')close();
   else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!open){begin();return}const step=e.key==='ArrowDown'?1:-1;let next=active<0?(step===1?-1:0):active;for(let i=0;i<visible.length;i++){next=(next+step+visible.length)%visible.length;if(!visible[next].disabled){setActive(next);break}}}
   else if(e.key==='Enter'&&open){e.preventDefault();if(active>=0)choose(active)}
  }}/>
  <svg className="ftg-search-chevron" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
  <select {...nativeProps} className="ftg-search-native" id={id?id+'-native':undefined} ref={ref} tabIndex={-1} aria-hidden="true" autoFocus={false} onInvalid={e=>{e.preventDefault();setInvalid(true);input.current?.focus();onInvalid?.(e)}}>{children}</select>
  {open&&<div ref={menu} popover="manual" className="ftg-search-menu" onMouseDown={e=>e.preventDefault()}>
   <div className="ftg-search-count" role="status" aria-live="polite">{touch&&!typing&&options.length>8?<button type="button" className="ftg-search-type" onClick={e=>{e.preventDefault();e.stopPropagation();startTyping()}}>⌨ Suchen – eintippen statt blättern</button>:<>{matches.length} Treffer{matches.length>100?' · erste 100, Suche weiter eingrenzen':''}</>}</div>
   <div role="listbox" id={listId} aria-label={label}>{visible.map((option,index)=><div key={index+':'+option.value} role="option" id={listId+'-'+index} aria-selected={native.current?.value===option.value} aria-disabled={option.disabled} data-active={index===active} className="ftg-search-option" onMouseMove={()=>{if(!option.disabled)setActive(index)}} onClick={e=>{e.preventDefault();e.stopPropagation();choose(index)}}>{option.label||'Keine Auswahl'}</div>)}</div>
   {!matches.length&&<div className="ftg-search-empty">Keine passenden Einträge. Suche ändern oder kürzen.</div>}
  </div>}
  {invalid&&<span id={uid+'-error'} className="ftg-search-error" role="alert">Bitte einen gültigen Eintrag aus der Liste auswählen.</span>}
 </span>
});
export default SearchableSelect;
