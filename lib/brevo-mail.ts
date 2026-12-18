import { env } from "cloudflare:workers";
import { mailHeader } from "./mail-logo";

type BrevoMail = {
  toEmail: string;
  toName: string;
  subject: string;
  text: string;
  tags?: string[];
  language?: string;
  html?: string;
  attachment?: { name: string; content: string };
  attachments?: { name: string; content: string }[];
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] || character);
}

function mailHtml(text: string,language='de') {
  const content = escapeHtml(text).replace(/\n/g, "<br>");
  return `<!doctype html><html lang="${escapeHtml(language)}" dir="${language==='ar'?'rtl':'ltr'}"><body style="margin:0;background:#f3f5f7;font-family:Arial,Helvetica,sans-serif;color:#20242b"><div style="max-width:640px;margin:0 auto;padding:28px 16px"><div style="background:#ffffff;border:1px solid #e1e5e9;border-radius:14px;overflow:hidden"><div style="height:7px;background:#c51d2a"></div><div style="padding:26px 28px">${mailHeader('<span style="color:#c51d2a;font-size:14px;font-weight:700">Fahrschulteam Thorsten Gels</span>')}<div style="font-size:16px;line-height:1.6">${content}</div></div><div style="border-top:1px solid #eceff2;padding:16px 28px;color:#737b85;font-size:12px;line-height:1.5">Fahrschulteam Thorsten Gels · Rheiner Str. 158 · 49809 Lingen (Ems)<br>Telefon 0591 51403 · lingen@fahrschulteam.info</div></div></div></body></html>`;
}

export async function sendBrevoMail(mail: BrevoMail) {
  if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) throw new Error("Brevo ist nicht vollständig eingerichtet.");
  if (!emailPattern.test(mail.toEmail)) throw new Error("Die E-Mail-Adresse des Empfängers ist ungültig.");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json" },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME || "Fahrschulteam Thorsten Gels" },
      replyTo: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME || "Fahrschulteam Thorsten Gels" },
      to: [{ email: mail.toEmail, name: mail.toName }],
      subject: mail.subject,
      htmlContent: mail.html || mailHtml(mail.text,mail.language),
      textContent: mail.text,
      tags: mail.tags || ["verwaltung"],
      ...((mail.attachments?.length || mail.attachment) ? { attachment: [...(mail.attachment ? [mail.attachment] : []), ...(mail.attachments || [])] } : {}),
    }),
  });
  if (!response.ok) {
    const providerText = await response.text().catch(() => "");
    console.error("brevo:send", response.status, providerText.slice(0, 500));
    throw new Error("Brevo hat den Versand abgelehnt.");
  }
  return await response.json() as { messageId?: string };
}
