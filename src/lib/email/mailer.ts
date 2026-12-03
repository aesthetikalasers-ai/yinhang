/**
 * Outbound email.
 *
 * Resend is used over plain HTTPS so the project does not need an SDK. In
 * development, an unconfigured mailer logs the message instead of failing, which
 * keeps the reset flow testable without credentials. In production a missing
 * configuration is an error, never a silent drop.
 */

type MailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export function mailerConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
}

export async function sendMail(input: MailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;

  if (!apiKey || !from) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("MAIL_NOT_CONFIGURED");
    }
    console.info(`[mail:dev] to=${input.to}\n${input.subject}\n${input.text}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      ...(input.html ? { html: input.html } : {})
    }),
    signal: AbortSignal.timeout(10_000)
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`MAIL_FAILED ${response.status} ${detail.slice(0, 200)}`);
  }
}

/** Absolute base URL used in emailed links. */
export function appUrl(): string {
  const configured = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  if (process.env.NODE_ENV === "production") {
    // A reset link pointing at localhost is worse than a visible failure.
    throw new Error("APP_URL_NOT_CONFIGURED");
  }
  return "http://localhost:3000";
}