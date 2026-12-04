import assert from 'node:assert/strict';
const base='http://localhost:5173';
async function req(path,method='GET',body,status=200){const r=await fetch(base+path,{method,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});const j=await r.json();assert.equal(r.status,status,`${method} ${path} ${JSON.stringify(j)}`);return j;}
const stamp=Date.now(), staff=await req('/api/staff','POST',{firstName:'Saldo',lastName:String(stamp),role:'Fahrlehrer'},201), student=await req('/api/students','POST',{firstName:'Saldo',lastName:String(stamp),licenseClass:'B'},201);
const body={studentId:student.id,staffId:staff.id};const query=`/api/invoice-requests?staffId=${staff.id}`;
await req('/api/invoice-requests','POST',body,403);
await req('/api/student-instructors','POST',body);
await req(`/api/students/${student.id}/services`,'POST',{description:'Testleistung',quantity:1,unitPriceCents:50000,taxRate:0},201);
assert.equal((await req(query)).alerts.length,0);await req('/api/invoice-requests','POST',body,409);
await req(`/api/students/${student.id}/services`,'POST',{description:'Zusatz',quantity:1,unitPriceCents:1,taxRate:0},201);
assert.equal((await req(query)).alerts[0].balanceCents,50001);
await Promise.all([req('/api/invoice-requests','POST',body),req('/api/invoice-requests','POST',body)]);
const alert=(await req(query)).alerts[0];assert.ok(alert.requestedAt);assert.equal((await req('/api/invoice-requests')).alerts.filter(a=>a.studentId===student.id).length,1);
await req('/api/invoice-requests','POST',body);assert.equal((await req(query)).alerts[0].requestedAt,alert.requestedAt);
await req('/api/invoice-requests','PATCH',{studentId:student.id,requestedAt:'stale'},409);
await req('/api/invoice-requests','PATCH',{studentId:student.id,requestedAt:alert.requestedAt});assert.equal((await req('/api/invoice-requests')).alerts.some(a=>a.studentId===student.id),false);
await req('/api/invoice-requests','POST',body);assert.ok((await req(query)).alerts[0].requestedAt);
console.log('PASS: >500 threshold, current server balance, assignment check, concurrent duplicate protection, office visibility and resolution');console.log(JSON.stringify(body));
