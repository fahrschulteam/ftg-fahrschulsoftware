export type SelectionOption = {value:string;label:string;disabled:boolean;group?:string};
export function searchText(value:string){return value.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').trim();}
export function matchingOptions(options:SelectionOption[],query:string){
  const tokens=searchText(query).split(/\s+/).filter(Boolean);
  return options.filter(option=>{
    const text=option.label+' '+option.value+' '+(option.group||'');
    const haystack=searchText(text)+' '+searchText(text.toLocaleLowerCase('de-DE').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue'));
    return tokens.every(token=>haystack.includes(token));
  });
}
