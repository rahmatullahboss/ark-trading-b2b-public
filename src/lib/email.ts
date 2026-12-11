import { escapeHtml } from './newsletter';
import { SITE_DOMAIN } from './config';

type InquiryNotificationEnv = {
  apiKey?: string;
  fromEmail?: string;
  fromName?: string;
};

export async function sendInquiryNotification(env: InquiryNotificationEnv, inquiry: {
  name: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  product?: string | null;
  message: string;
  source: string;
  locale: string;
}) {
  if (!env.apiKey) {
    console.warn('[Email] BREVO_API_KEY is not set. Skipping email notification.');
    return false;
  }

  if (!env.fromEmail) {
    console.warn('[Email] BREVO_FROM_EMAIL is not set. Skipping email notification.');
    return false;
  }

  const safeName = escapeHtml(inquiry.name);
  const safeEmail = escapeHtml(inquiry.email);
  const safePhone = inquiry.phone ? escapeHtml(inquiry.phone) : null;
  const safeCompany = inquiry.company ? escapeHtml(inquiry.company) : null;
  const safeProduct = inquiry.product ? escapeHtml(inquiry.product) : null;
  const safeMessage = escapeHtml(inquiry.message);
  const safeSource = escapeHtml(inquiry.source);
  const safeLocale = escapeHtml(inquiry.locale);

  const htmlBody = `
    <h2>New Inquiry Received</h2>
    <p><strong>Name:</strong> ${safeName}</p>
    <p><strong>Email:</strong> ${safeEmail}</p>
    ${safePhone ? `<p><strong>Phone:</strong> ${safePhone}</p>` : ''}
    ${safeCompany ? `<p><strong>Company:</strong> ${safeCompany}</p>` : ''}
    ${safeProduct ? `<p><strong>Product Interest:</strong> ${safeProduct}</p>` : ''}
    <p><strong>Source / Locale:</strong> ${safeSource} / ${safeLocale}</p>
    <hr />
    <p><strong>Message:</strong></p>
    <p style="white-space: pre-wrap; background: #f4f4f4; padding: 12px; border-radius: 4px;">${safeMessage}</p>
  `;

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        sender: {
          email: env.fromEmail,
          name: env.fromName || 'Ark Trading',
        },
        to: [{ email: 'info@arktrading.co.jp', name: 'Ark Trading' }],
        subject: `New Inquiry from ${safeName} ${safeProduct ? `[${safeProduct}]` : ''}`,
        htmlContent: htmlBody,
        replyTo: {
          email: inquiry.email,
          name: inquiry.name,
        }
      })
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[Email Failed] Brevo API responded with ${res.status}: ${errorText}`);
      return false;
    }

    console.log('[Email] Inquiry notification sent successfully.');
    return true;
  } catch (err) {
    console.error('[Email Failed] Network error calling Brevo API', err);
    return false;
  }
}

type InquiryReplyEnv = {
  apiKey?: string;
  fromEmail?: string;
  fromName?: string;
};

function convertPlainTextToHtml(value: string): string {
  return escapeHtml(value).replace(/\n/g, '<br />');
}

function ensureAbsoluteUrl(value?: string | null): string | null {
  if (!value) return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    return `${SITE_DOMAIN}${trimmed}`;
  }

  return `${SITE_DOMAIN}/${trimmed}`;
}

export function buildInquiryReplyHtml(input: {
  subject: string;
  message: string;
  preheader?: string | null;
  representativeImageUrl?: string | null;
  signatureImageUrl?: string | null;
  representativeName?: string | null;
  representativeTitle?: string | null;
  companyName?: string | null;
  replyEmail?: string | null;
}): string {
  const representativeImageUrl = ensureAbsoluteUrl(input.representativeImageUrl);
  const signatureImageUrl = ensureAbsoluteUrl(input.signatureImageUrl);
  const representativeName = escapeHtml(input.representativeName || input.companyName || 'Ark Trading');
  const representativeTitle = escapeHtml(input.representativeTitle || 'Export Representative');
  const companyName = escapeHtml(input.companyName || 'Ark Trading');
  const replyEmail = input.replyEmail ? escapeHtml(input.replyEmail) : null;
  const preheader = escapeHtml(input.preheader || 'Reply from Ark Trading');

  return `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>${escapeHtml(input.subject)}</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f3f4f6; font-family:Arial, Helvetica, sans-serif; color:#0f172a;">
    <div style="display:none; max-height:0; overflow:hidden; opacity:0; mso-hide:all;">
      ${preheader}
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%; border-collapse:collapse; background-color:#f3f4f6;">
      <tr>
        <td align="center" style="padding:20px 12px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%; max-width:640px; border-collapse:separate; background-color:#ffffff; border:1px solid #e5e7eb; border-radius:18px; overflow:hidden;">
            <tr>
              <td style="padding:28px 24px; background-color:#0f172a; background-image:linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color:#ffffff;">
                <p style="margin:0 0 8px; font-size:12px; line-height:18px; letter-spacing:0.18em; text-transform:uppercase; color:#fecaca;">
                  ${companyName}
                </p>
                <h1 style="margin:0; font-size:24px; line-height:32px; font-weight:700; color:#ffffff;">
                  ${escapeHtml(input.subject)}
                </h1>
              </td>
            </tr>
            ${representativeImageUrl ? `
            <tr>
              <td style="padding:24px 24px 0;">
                <img
                  src="${representativeImageUrl}"
                  alt="${representativeName}"
                  width="592"
                  style="display:block; width:100%; max-width:592px; height:auto; border:0; border-radius:16px; object-fit:contain; background-color:#e5e7eb;"
                />
              </td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding:24px 24px 8px; font-size:16px; line-height:28px; color:#0f172a;">
                ${convertPlainTextToHtml(input.message)}
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 24px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%; border-collapse:collapse;">
                  <tr>
                    <td style="padding-top:16px; border-top:1px solid #e5e7eb; font-size:14px; line-height:22px; color:#475569;">
                      Kind regards,<br />
                      <strong style="color:#0f172a;">${representativeName}</strong><br />
                      <span>${representativeTitle}</span><br />
                      <span>${companyName}</span>
                      ${replyEmail ? `<br /><a href="mailto:${replyEmail}" style="color:#b91c1c; text-decoration:none;">${replyEmail}</a>` : ''}
                    </td>
                  </tr>
                  ${signatureImageUrl ? `
                  <tr>
                    <td style="padding-top:16px;">
                      <img
                        src="${signatureImageUrl}"
                        alt="Signature"
                        width="220"
                        style="display:block; width:100%; max-width:220px; height:auto; border:0;"
                      />
                    </td>
                  </tr>
                  ` : ''}
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `;
}

export async function sendInquiryReplyEmail(
  env: InquiryReplyEnv,
  input: {
    inquiryId: string;
    toEmail: string;
    toName?: string | null;
    subject: string;
    message: string;
    inReplyTo?: string | null;
    representativeImageUrl?: string | null;
    signatureImageUrl?: string | null;
    representativeName?: string | null;
    representativeTitle?: string | null;
    companyName?: string | null;
  },
) {
  if (!env.apiKey) {
    return { ok: false, error: 'BREVO_API_KEY is not configured.' };
  }

  if (!env.fromEmail) {
    return { ok: false, error: 'BREVO_FROM_EMAIL is not configured.' };
  }

  const htmlMessage = buildInquiryReplyHtml({
    subject: input.subject,
    message: input.message,
    representativeImageUrl: input.representativeImageUrl,
    signatureImageUrl: input.signatureImageUrl,
    representativeName: input.representativeName || env.fromName || 'Ark Trading',
    representativeTitle: input.representativeTitle || 'Export Representative',
    companyName: input.companyName || 'Ark Trading',
    replyEmail: env.fromEmail,
    preheader: input.message.slice(0, 120),
  });

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: {
        email: env.fromEmail,
        name: env.fromName || 'Ark Trading',
      },
      to: [{
        email: input.toEmail,
        name: input.toName || undefined,
      }],
      subject: input.subject,
      htmlContent: htmlMessage,
      headers: {
        'X-Ark-Inquiry-Id': input.inquiryId,
        ...(input.inReplyTo ? { 'In-Reply-To': input.inReplyTo } : {}),
      },
    }),
  });

  if (!response.ok) {
    return { ok: false, error: await response.text() };
  }

  const data = await response.json() as { messageId?: string };
  return {
    ok: true,
    messageId: data.messageId || null,
  };
}
