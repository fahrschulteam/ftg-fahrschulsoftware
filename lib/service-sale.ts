import {eq} from 'drizzle-orm';
import {getDb} from '@/db';
import {priceCatalog,serviceEntries,students} from '@/db/schema';
import {mainCostClass,studentClasses} from './class-training';
import {resolvePrice} from './pricing';
import {writeAuditLog} from './audit-log';
import {priceMatchesStudentClasses,priceMatchesSelectedClass} from './price-display';
export async function sellCatalogueService(studentId:string,p:Record<string,unknown>,actor='Verwaltung'){
 const db=getDb(),requestId=String(p.requestId||''),date=String(p.serviceDate||''),licenseClass=String(p.licenseClass||''),quantity=Number(p.quantity),gross=Number(p.grossAmountCents);
 if(!/^[a-f0-9-]{36}$/i.test(requestId)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(quantity)||quantity<=0||quantity>10000||!Number.isSafeInteger(gross)||gross<0||gross>100000000)return Response.json({error:'Datum, Menge und Preis bitte prüfen.'},{status:400});
 if(Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return Response.json({error:'Bitte ein gültiges Datum eingeben.'},{status:400});
 const id='sale:'+studentId+':'+requestId;
 const [existing]=await db.select().from(serviceEntries).where(eq(serviceEntries.id,id)).limit(1);
 if(existing)return Response.json({ok:true,id});
 const [student]=await db.select().from(students).where(eq(students.id,studentId)).limit(1);
 if(!student||student.status==='archiviert')return Response.json({error:'Schüler fehlt oder ist archiviert.'},{status:400});
 const profile={licenseClass:student.licenseClass,data:JSON.parse(student.data||'{}')},classes=studentClasses(profile);
 if(!classes.includes(licenseClass))return Response.json({error:'Bitte eine Ausbildungsklasse des Schülers auswählen.'},{status:400});
 const [price]=await db.select().from(priceCatalog).where(eq(priceCatalog.id,String(p.catalogPriceId||''))).limit(1);
 if(!price||!price.saleEnabled||price.effectiveFrom>date||price.updatedAt!==p.priceUpdatedAt)return Response.json({error:'Die gespeicherte Leistung wurde geändert oder ist nicht verfügbar. Bitte die Auswahl neu laden.'},{status:409});
 if(!priceMatchesStudentClasses(price.profile,price.category,classes)||!priceMatchesSelectedClass(price.profile,price.category,licenseClass))return Response.json({error:'Diese Leistung gehört nicht zu den Ausbildungsklassen des Schülers.'},{status:400});
 const custom=price.profile.startsWith('Zusatzleistungen'),reference=custom?price.referenceQuantity:1;
 if(custom&&(!['anzahl','minuten'].includes(price.quantityUnit)||!Number.isSafeInteger(reference)||reference<1||(price.quantityUnit==='minuten'&&!Number.isInteger(quantity))))return Response.json({error:'Bitte Bezugsgröße und ganze Minutenzahl prüfen.'},{status:400});
 if(custom&&(price.quantityUnit==='minuten'||reference!==1)&&(p.quantityUnit!==price.quantityUnit||p.referenceQuantity!==reference))return Response.json({error:'Die Bezugsgröße wurde erweitert. Bitte die App neu laden und die Leistung erneut auswählen.'},{status:409});
 const billedQuantity=quantity/reference,unitLabel=price.quantityUnit==='minuten'?'Minuten':'Stück',description=custom?`${price.description} (je ${reference} ${unitLabel})`:price.description;
 const shared=['lernmaterial','theoriepruefung','antrag','unfallversicherung'].includes(price.category);
 let assigned=licenseClass;
 if(shared){const fees:Record<string,number>={};for(const c of classes){const f=await resolvePrice(c,'grundbetrag',studentId);fees[c]=Math.round(f.unitPriceCents*(1+f.taxRate/100));}const services=await db.select().from(serviceEntries).where(eq(serviceEntries.studentId,studentId));assigned=mainCostClass(profile,services,fees);}
 const now=new Date().toISOString();
 await db.insert(serviceEntries).values({id,studentId,kind:assigned+':'+price.category,description,serviceDate:date,quantity:billedQuantity,unitPriceCents:gross/(1+price.taxRate/100),taxRate:price.taxRate,status:'offen',source:'Leistungsverkauf',note:`${custom?`Erfasst: ${quantity} ${unitLabel} · Preis je ${reference} ${unitLabel} · `:''}Bruttopreis: ${(gross/100).toFixed(2)} EUR · Preisliste: ${price.source} · ${price.profile} · ${price.effectiveFrom}`,createdAt:now,updatedAt:now}).onConflictDoNothing();
 await writeAuditLog({entityType:'service',entityId:id,action:'angelegt',summary:`Leistung „${price.description}“ verkauft.`,actor,details:{studentId,reason:'Leistungsverkauf',before:null,after:{description,serviceDate:date,quantity:billedQuantity,enteredQuantity:quantity,quantityUnit:price.quantityUnit,referenceQuantity:reference,grossAmountCents:gross,taxRate:price.taxRate,status:'offen'}}});
 return Response.json({ok:true,id},{status:201});
}
