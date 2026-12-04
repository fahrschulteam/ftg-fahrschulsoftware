declare namespace Cloudflare {
  interface Env {
    OPENAI_API_KEY?: string;
    BREVO_API_KEY?: string;
    BREVO_SMS_SENDER?: string;
    BREVO_SENDER_EMAIL?: string;
    BREVO_SENDER_NAME?: string;
    FTG_ADMIN_EMAILS?: string;
    STUDENT_PORTAL_ORIGIN?: string;
    STUDENT_PORTAL_ENABLED?: string;
    DB?: D1Database;
    DOCUMENTS: R2Bucket;
  }
}
