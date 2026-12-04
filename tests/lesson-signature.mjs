import assert from 'node:assert/strict';
const base='http://localhost:5173';
async function req(path,method='GET',body,status=200){const r=await fetch(base+path,{method,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});const j=await r.json();assert.equal(r.status,status,JSON.stringify(j));return j;}
const stamp=Date.now();
const staff=await req('/api/staff','POST',{firstName:'Kalender',lastName:String(stamp),role:'Fahrlehrer'},201);
const student=await req('/api/students','POST',{firstName:'Kalender',lastName:String(stamp),licenseClass:'B'},201);
const lesson=await req('/api/appointments','POST',{type:'fahrstunde',studentId:student.id,appointmentDate:'2026-09-18',startTime:'08:00',endTime:'09:30',instructor:`Kalender ${stamp}`,licenseClass:'B',lessonKind:'uebungsfahrt'},201);
await req(`/api/appointments/${lesson.id}`,'PUT',{status:'durchgeführt'});
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=';
const sign={appointmentId:lesson.id,studentId:student.id,action:'sign'};
await req('/api/mobile/attendance','POST',{...sign,studentSignature:'',instructorSignature:png},400);
await req('/api/mobile/attendance','POST',{...sign,studentSignature:png});
const row=(await req(`/api/mobile/attendance?appointmentId=${lesson.id}`)).attendance[0];assert.equal(row.instructorSignature,'');assert.ok(row.signedAt);assert.equal(row.studentSignature,png);
await req('/api/mobile/attendance','POST',{...sign,studentSignature:png},409);
const group=await req('/api/appointments','POST',{type:'theorie',title:'Theorie',appointmentDate:'2026-09-18',startTime:'10:00',endTime:'11:30',instructor:`Kalender ${stamp}`,licenseClass:'B'},201);
await req('/api/mobile/attendance','PUT',{appointmentId:group.id,studentIds:[student.id]});await req('/api/mobile/attendance','POST',{appointmentId:group.id,studentId:student.id,action:'complete'});
await req('/api/mobile/attendance','POST',{appointmentId:group.id,studentId:student.id,action:'sign',studentSignature:png},400);
console.log('PASS: driving lesson accepts pupil signature alone; pupil signature and signature lock remain required; other types unchanged');
