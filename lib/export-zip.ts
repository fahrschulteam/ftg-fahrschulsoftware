// Uncompressed ZIP, UTF-8 filenames. Deliberately bounded by the caller.
export function exportZip(files:{name:string;bytes:Uint8Array}[]) {
  const encoder=new TextEncoder(); const parts:Uint8Array[]=[]; const central:Uint8Array[]=[]; let offset=0;
  const crc=(b:Uint8Array)=>{let c=0xffffffff;for(const v of b){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
  for(const file of files){const name=encoder.encode(file.name),sum=crc(file.bytes),head=new Uint8Array(30+name.length),v=new DataView(head.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,sum,true);v.setUint32(18,file.bytes.length,true);v.setUint32(22,file.bytes.length,true);v.setUint16(26,name.length,true);head.set(name,30);parts.push(head,file.bytes);
    const entry=new Uint8Array(46+name.length),e=new DataView(entry.buffer);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint32(16,sum,true);e.setUint32(20,file.bytes.length,true);e.setUint32(24,file.bytes.length,true);e.setUint16(28,name.length,true);e.setUint32(42,offset,true);entry.set(name,46);central.push(entry);offset+=head.length+file.bytes.length;
  }
  const size=central.reduce((n,b)=>n+b.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,offset,true);const all=[...parts,...central,end],result=new Uint8Array(offset+size+22);let pos=0;for(const p of all){result.set(p,pos);pos+=p.length;}return result;
}
