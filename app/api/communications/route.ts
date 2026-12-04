import {validateEmailAttachments} from '@/lib/email-attachments';
import {submitBrevoSms} from '@/lib/brevo-sms';
import {smsPhone} from '@/lib/appointment-sms-format';
import {refreshDeliveryStatus} from "@/lib/mail-delivery";
import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { communicationMessages, students, invoices } from "../../../db/schema";
import { sendBrevoMail } from "../../../lib/brevo-mail";

const clean = (value: unknown, length = 5000) => String(value ?? "").trim().slice(0, length);

export async function GET() {
  try {
    await refreshDeliveryStatus();
    const rows = await getDb()
      .select({ message: communicationMessages, firstName: students.firstName, lastName: students.lastName })
      .from(communicationMessages)
      .leftJoin(students, eq(communicationMessages.studentId, students.id))
      .orderBy(desc(communicationMessages.createdAt));
    return Response.json({ messages: rows.map(({ message, firstName, lastName }) => ({ ...message, studentName: [firstName, lastName].filter(Boolean).join(" ") })) });
  } catch (error) {
    console.error("communications:get", error);
    return Response.json({ error: "Kommunikationsverlauf konnte nicht geladen werden." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if(Number(request.headers.get('content-length'))>7200000)return Response.json({error:'Anhänge sind zu groß.'},{status:413});
    const raw=await request.text();
    if(raw.length>7200000)return Response.json({error:'Anhänge sind zu groß.'},{status:413});
    const body = JSON.parse(raw) as Record<string, unknown>;
    let attachments;try{attachments=validateEmailAttachments(body.attachments);}catch(error){return Response.json({error:(error as Error).message},{status:400});}
    if(attachments.length&&(body.channel!=='email'||body.status!=='versendet'))return Response.json({error:'Anhänge können nur mit einer E-Mail versendet werden.'},{status:400});
    const studentId = clean(body.studentId, 80);
    const channel = clean(body.channel, 20) || "email";
    const subject = clean(body.subject, 240);
    const messageBody = clean(body.body, 8000);
    const requestedStatus = body.status === "versendet" ? "versendet" : "entwurf";
    if (!studentId || !messageBody) return Response.json({ error: "Fahrschüler und Nachricht sind erforderlich." }, { status: 400 });
    const db = getDb();
    const [student] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
    if (!student) return Response.json({ error: "Fahrschüler wurde nicht gefunden." }, { status: 404 });
    const relatedInvoiceId = clean(body.relatedInvoiceId,80);
    if(relatedInvoiceId){const [bill]=await db.select().from(invoices).where(eq(invoices.id,relatedInvoiceId)).limit(1);if(!bill||bill.studentId!==studentId||['entwurf','storniert'].includes(bill.status)||channel!=='email')return Response.json({error:'Bitte eine freigegebene Rechnung dieses Schülers für den E-Mail-Versand auswählen.'},{status:400});}
    const recipient = clean(body.recipient, 240) || (channel === "sms" ? student.phone : student.email);
    if (!recipient && channel !== "portal") return Response.json({ error: `Für ${channel === "sms" ? "SMS" : "E-Mail"} fehlt eine Empfängeradresse.` }, { status: 400 });
    if (requestedStatus === "versendet" && channel === "email" && !subject) return Response.json({ error: "Bitte einen Betreff eingeben." }, { status: 400 });
    if (channel === 'sms' && requestedStatus === 'versendet' && !smsPhone(recipient)) return Response.json({error:'Bitte eine gültige Mobilnummer eingeben.'},{status:400});
    const now = new Date().toISOString();
    let status = requestedStatus;
    let deliveryError = "";
    let providerMessageId="";
    if (requestedStatus === "versendet" && channel === "email") {
      try {
        const sent=await sendBrevoMail({
          toEmail: recipient,
          toName: `${student.firstName} ${student.lastName}`,
          subject,
          text: messageBody,
          attachments,
          tags: ["verwaltung", "fahrschueler-kommunikation"],
        });
        providerMessageId=sent.messageId||"";
      } catch (error) {
        status = "fehlgeschlagen";
        deliveryError = error instanceof Error ? error.message : "E-Mail konnte nicht versendet werden.";
      }
    }
    if (requestedStatus === 'versendet' && channel === 'sms') {
      try {
        const response = await submitBrevoSms(recipient, messageBody, 'ftg-verwaltung');
        if (!response.ok) {
          status = 'fehlgeschlagen';
          deliveryError = response.status === 429 ? 'SMS-Dienst ist ausgelastet. Bitte später erneut versuchen.' : 'SMS nicht gesendet. Bitte SMS-Freigabe, Absender und Guthaben in Brevo prüfen.';
        } else {
          status = 'unklar';
          const result = await response.json() as {messageId?:string|number};
          if (result.messageId !== undefined && result.messageId !== null && String(result.messageId)) {providerMessageId=String(result.messageId);status='versendet';}
          else deliveryError='SMS-Versand nicht eindeutig bestätigt. Bitte vor einem erneuten Versand in Brevo prüfen.';
        }
      } catch {
        status = 'unklar';
        deliveryError = 'SMS-Versand nicht eindeutig bestätigt. Bitte vor einem erneuten Versand in Brevo prüfen.';
      }
    }
    const row = {
      id: crypto.randomUUID(), studentId, channel, direction: "ausgehend", recipient,
      subject, body: messageBody, status, providerMessageId, relatedInvoiceId, relatedContractId: clean(body.relatedContractId, 80),
      sentAt: status === "versendet" ? now : "", createdAt: now, updatedAt: now,
    };
    await db.insert(communicationMessages).values(row);
    if (deliveryError) return Response.json({ error: `${deliveryError} Der Versandstatus wurde im Verlauf gespeichert.`, message: { ...row, studentName: `${student.firstName} ${student.lastName}` } }, { status: 502 });
    return Response.json({ message: { ...row, studentName: `${student.firstName} ${student.lastName}` } }, { status: 201 });
  } catch (error) {
    console.error("communications:post", error);
    return Response.json({ error: "Nachricht konnte nicht gespeichert werden." }, { status: 500 });
  }
}
