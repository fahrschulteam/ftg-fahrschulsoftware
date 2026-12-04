// Stored ZIP entries are emitted one at a time. Never accumulate all originals.
// Classic ZIP is bounded below 1 GiB / 10,002 entries by the backup caller.
export type BackupZipEntry={name:string;bytes:Uint8Array};
export async function* backupZip(files:AsyncIterable<BackupZipEntry>){
 const encoder=new TextEncoder(),central:Uint8Array[]=[];let offset=0,count=0;
 const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
 const crc=(bytes:Uint8Array)=>{let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
 for await(const file of files){
  if(!/^(?:database\.json|manifest\.json|objects\/\d{6}\.bin|data\/\d{6}\.json)$/.test(file.name)||++count>10002)throw Error('Ungültiger Sicherungseintrag.');
  const name=encoder.encode(file.name),sum=crc(file.bytes),head=new Uint8Array(30+name.length),h=new DataView(head.buffer);h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint32(14,sum,true);h.setUint32(18,file.bytes.length,true);h.setUint32(22,file.bytes.length,true);h.setUint16(26,name.length,true);head.set(name,30);
  const tail=new Uint8Array(46+name.length),v=new DataView(tail.buffer);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint32(16,sum,true);v.setUint32(20,file.bytes.length,true);v.setUint32(24,file.bytes.length,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true);tail.set(name,46);central.push(tail);offset+=head.length+file.bytes.length;if(offset>1024*1024*1024)throw Error('Sicherung über 1 GiB; vollständig abgebrochen.');yield head;yield file.bytes;
 }
 const size=central.reduce((n,b)=>n+b.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,count,true);e.setUint16(10,count,true);e.setUint32(12,size,true);e.setUint32(16,offset,true);for(const part of central)yield part;yield end;
}
export function backupZipStream(files:AsyncIterable<BackupZipEntry>){const iterator=backupZip(files);return new ReadableStream<Uint8Array>({async pull(controller){try{const next=await iterator.next();if(next.done)controller.close();else controller.enqueue(next.value);}catch(e){console.error('[ftg-backup-stream]',(e as Error).message);controller.error(e);}},async cancel(){await iterator.return(undefined);}});}
