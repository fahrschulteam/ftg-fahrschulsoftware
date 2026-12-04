import { env } from 'cloudflare:workers';
import { smsPhone, smsNeedsUnicode } from './appointment-sms-format';

// Retry only an explicit rate-limit rejection. Never replay an ambiguous send.
export async function submitBrevoSms(recipient: string, content: string, tag: string): Promise<Response> {
 const phone = smsPhone(recipient);
 if (!phone) throw Error('Bitte eine gültige Mobilnummer eingeben.');
 if (!env.BREVO_API_KEY) throw Error('SMS-Versand ist noch nicht eingerichtet.');
 const sender = env.BREVO_SMS_SENDER || 'FTG';
 if (!/^[a-zA-Z0-9]{1,11}$/.test(sender)) throw Error('Bitte den SMS-Absender in Brevo prüfen.');
 const deadline = AbortSignal.timeout(10000);
 for (let attempt = 0; ; attempt++) {
  const response = await fetch('https://api.brevo.com/v3/transactionalSMS/send', {
   method: 'POST', signal: deadline,
   headers: {'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json'},
   body: JSON.stringify({sender, recipient: phone, content, type: 'transactional', tag, unicodeEnabled: smsNeedsUnicode(content)}),
  });
  if (response.status !== 429 || attempt === 1) return response;
  const retry = response.headers.get('retry-after');
  const delay = retry === null ? 1000 : /^\d+(\.\d+)?$/.test(retry) ? Number(retry)*1000 : Date.parse(retry)-Date.now();
  if (!Number.isFinite(delay) || delay > 2000) return response;
  await response.body?.cancel();
  await new Promise(resolve => setTimeout(resolve, Math.max(0, delay)));
 }
}
